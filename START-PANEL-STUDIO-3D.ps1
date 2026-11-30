[CmdletBinding()]
param(
    [ValidateRange(1024, 65535)]
    [int]$Port = 8780,
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$rootDir = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$prefix = "http://127.0.0.1:$Port/"

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".ico"  = "image/x-icon"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "Schneider 3D Switchgear Panel Studio listening on $prefix" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor Gray

if (-not $NoBrowser) {
    Start-Process $prefix | Out-Null
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        try {
            $relPath = $request.Url.AbsolutePath.TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($relPath)) { $relPath = "index.html" }
            $safeRel = $relPath.Replace('/', '\')
            $candidate = [System.IO.Path]::GetFullPath((Join-Path $rootDir $safeRel))

            if (-not $candidate.StartsWith($rootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
                $response.StatusCode = 403
                $response.Close()
                continue
            }
            if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
                $response.StatusCode = 404
                $response.Close()
                continue
            }

            $ext = [System.IO.Path]::GetExtension($candidate).ToLowerInvariant()
            $response.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
            $bytes = [System.IO.File]::ReadAllBytes($candidate)
            $response.ContentLength64 = $bytes.Length
            $response.OutputStream.Write($bytes, 0, $bytes.Length)
            $response.OutputStream.Close()
        } catch {
            try { $response.StatusCode = 500; $response.Close() } catch { }
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
