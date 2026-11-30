<#
.SYNOPSIS
    Offline PDF Catalog Page Indexer & High-Resolution Renderer (Schneider / ABB / Siemens).
    Uses built-in Windows 10/11 WinRT APIs (Windows.Data.Pdf + Windows.Media.Ocr) — zero external installs.
    Bypasses upload size limits by scanning multi-megabyte catalogs directly from disk.
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$PdfPath,

    [string]$OutDir = "",

    [string[]]$Keywords = @("Dimensions", "Mounting", "Drilling", "Derating", "Power Loss", "Catalogue Numbers", "Breaker"),

    [int[]]$RenderPages = @(),

    [int]$OcrWidth = 1000,

    [int]$RenderWidth = 1400
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $PdfPath)) {
    throw "PDF file not found: $PdfPath"
}

$resolvedPdf = (Resolve-Path -LiteralPath $PdfPath).Path
if ([string]::IsNullOrWhiteSpace($OutDir)) {
    $baseName = [System.IO.Path]::GetFileNameWithoutExtension($resolvedPdf)
    $OutDir = Join-Path $PSScriptRoot ("extracted_catalogs\" + $baseName)
}
if (-not (Test-Path -LiteralPath $OutDir)) {
    New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
}

Add-Type -AssemblyName System.Runtime.WindowsRuntime

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
})[0]
$asTaskAction = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction'
})[0]

function Await-WinRtResult($WinRtTask, $ResultType) {
    $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
    $netTask = $asTask.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
    return $netTask.Result
}

function Await-WinRtAction($WinRtTask) {
    $netTask = $asTaskAction.Invoke($null, @($WinRtTask))
    $netTask.Wait(-1) | Out-Null
}

[Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime] | Out-Null
[Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine, Windows.Media.Ocr, ContentType = WindowsRuntime] | Out-Null

$file = Await-WinRtResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($resolvedPdf)) ([Windows.Storage.StorageFile])
$pdf  = Await-WinRtResult ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$totalPages = [int]$pdf.PageCount
Write-Host ("Loaded PDF: {0} ({1} pages)" -f $resolvedPdf, $totalPages)

function Render-CatalogPagePng([int]$PageNum, [int]$WidthPx) {
    if ($PageNum -lt 1 -or $PageNum -gt $totalPages) { return $null }
    $outFile = Join-Path $OutDir ("page_{0}.png" -f $PageNum)
    $page = $pdf.GetPage([uint32]($PageNum - 1))
    $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
    $opts.DestinationWidth = [uint32]$WidthPx
    $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
    try {
        Await-WinRtAction ($page.RenderToStreamAsync($stream, $opts))
        $sz = [int]$stream.Size
        $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
        $null = Await-WinRtResult ($reader.LoadAsync([uint32]$sz)) ([uint32])
        $bytes = New-Object byte[] $sz
        $reader.ReadBytes($bytes)
        [System.IO.File]::WriteAllBytes($outFile, $bytes)
        return $outFile
    }
    finally {
        $stream.Dispose()
        $page.Dispose()
    }
}

$indexRows = @()

if ($RenderPages -and $RenderPages.Count -gt 0) {
    foreach ($p in $RenderPages) {
        $saved = Render-CatalogPagePng -PageNum $p -WidthPx $RenderWidth
        if ($saved) { Write-Host ("RENDERED p.{0} -> {1}" -f $p, $saved) }
    }
} else {
    $ocr = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
    if (-not $ocr) {
        throw "Windows OCR Engine is unavailable for the active user profile language."
    }
    $kwPattern = ($Keywords | ForEach-Object { [Regex]::Escape($_) }) -join "|"
    for ($p = 1; $p -le $totalPages; $p++) {
        $page = $pdf.GetPage([uint32]($p - 1))
        $opts = New-Object Windows.Data.Pdf.PdfPageRenderOptions
        $opts.DestinationWidth = [uint32]$OcrWidth
        $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
        try {
            Await-WinRtAction ($page.RenderToStreamAsync($stream, $opts))
            $stream.Seek(0)
            $dec = Await-WinRtResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
            $bmp = Await-WinRtResult ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
            $res = Await-WinRtResult ($ocr.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
            $txt = ($res.Text -replace '\s+', ' ').Trim()
            $matched = [string]::IsNullOrWhiteSpace($kwPattern) -or ($txt -match $kwPattern)
            if ($matched) {
                $snippet = if ($txt.Length -gt 180) { $txt.Substring(0, 180) } else { $txt }
                $pngPath = Render-CatalogPagePng -PageNum $p -WidthPx $RenderWidth
                $indexRows += [PSCustomObject]@{ Page = $p; PngPath = $pngPath; Preview = $snippet }
                Write-Host ("HIT p.{0}: {1}" -f $p, $snippet)
            }
            $bmp.Dispose()
        }
        finally {
            $stream.Dispose()
            $page.Dispose()
        }
    }
}

$indexFile = Join-Path $OutDir "catalog_index.json"
$indexRows | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $indexFile -Encoding UTF8
Write-Host ("Done. Indexed matches: {0}. Output folder: {1}" -f $indexRows.Count, $OutDir)
