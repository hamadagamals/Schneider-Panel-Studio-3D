<#
.SYNOPSIS
    Verifies file integrity, PowerShell/JS syntax, and offline invariants for Schneider-Panel-Studio-3D,
    and optionally initializes, commits, and publishes the repository to GitHub via git + gh CLI.
#>
[CmdletBinding()]
param(
    [switch]$VerifyOnly,
    [string]$RepoName = "Schneider-Panel-Studio-3D",
    [ValidateSet("public", "private")]
    [string]$Visibility = "public",
    [switch]$EnablePages,
    [string]$CommitMessage = "Release Schneider Panel Studio 3D v2.0.0 (EasyPact CVS 2024 + IEC 60890 + CNC + AI Copilot)"
)

$ErrorActionPreference = "Stop"
$root = [System.IO.Path]::GetFullPath($PSScriptRoot)

function Invoke-NativeQuiet {
    param([Parameter(Mandatory = $true)][scriptblock]$Command)
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        $output = & $Command 2>$null
        return [pscustomobject]@{ Output = $output; ExitCode = $LASTEXITCODE }
    } finally {
        $ErrorActionPreference = $prevEap
    }
}

Write-Host "=== 1. Verifying SHA256SUMS.txt ===" -ForegroundColor Cyan
$sumsFile = Join-Path $root "SHA256SUMS.txt"
if (-not (Test-Path -LiteralPath $sumsFile)) {
    throw "SHA256SUMS.txt not found in $root"
}

$verified = 0
$missing = 0
$mismatches = 0
$lines = Get-Content -LiteralPath $sumsFile -Encoding UTF8 | Where-Object { $_.Trim().Length -gt 0 }
foreach ($line in $lines) {
    if ($line -match '^([0-9a-fA-F]{64})\s+\*?(.+)$') {
        $expected = $matches[1].ToLowerInvariant()
        $relPosix = $matches[2].Trim()
        $fullPath = Join-Path $root ($relPosix.Replace('/', '\'))
        if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
            Write-Host "MISSING: $relPosix" -ForegroundColor Red
            $missing++
            continue
        }
        $actual = (Get-FileHash -LiteralPath $fullPath -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($actual -ne $expected) {
            Write-Host "MISMATCH: $relPosix (expected $expected, got $actual)" -ForegroundColor Red
            $mismatches++
        } else {
            $verified++
        }
    } else {
        Write-Host "INVALID CHECKSUM LINE: $line" -ForegroundColor Yellow
    }
}
Write-Host ("SHA256_VERIFIED={0} MISSING={1} MISMATCHES={2}" -f $verified, $missing, $mismatches)
if ($missing -gt 0 -or $mismatches -gt 0) {
    exit 1
}

Write-Host "`n=== 2. Verifying PowerShell AST ===" -ForegroundColor Cyan
$psAstErrors = 0
$psFiles = Get-ChildItem -LiteralPath $root -Filter "*.ps1" -File
foreach ($psf in $psFiles) {
    $errs = $null
    $toks = $null
    $null = [System.Management.Automation.Language.Parser]::ParseFile($psf.FullName, [ref]$toks, [ref]$errs)
    if ($errs.Count -gt 0) {
        Write-Host "AST ERROR in $($psf.Name):" -ForegroundColor Red
        $errs | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
        $psAstErrors += $errs.Count
    } else {
        Write-Host "  AST OK: $($psf.Name)" -ForegroundColor Green
    }
}
Write-Host "PS_AST_ERRORS=$psAstErrors"
if ($psAstErrors -gt 0) { exit 1 }

Write-Host "`n=== 3. Checking JS Syntax & Offline Zero-CDN Invariant ===" -ForegroundColor Cyan
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
    $jsChecked = 0
    $jsFiles = Get-ChildItem -LiteralPath (Join-Path $root "js") -Filter "*.js" -File
    foreach ($jsf in $jsFiles) {
        & node --check $jsf.FullName
        if ($LASTEXITCODE -ne 0) {
            Write-Host "JS SYNTAX FAIL: $($jsf.Name)" -ForegroundColor Red
            exit 1
        }
        $jsChecked++
    }
    Write-Host "JS_NODE_CHECK=$jsChecked PASSED" -ForegroundColor Green
} else {
    Write-Host "JS_NODE_CHECK=SKIPPED (node not installed on host)" -ForegroundColor Yellow
}

$indexHtml = Get-Content -LiteralPath (Join-Path $root "index.html") -Raw -Encoding UTF8
if ($indexHtml -match '<(script|link)[^>]+https?://') {
    Write-Host "OFFLINE_ZERO_CDN=FAILED (found external CDN reference in index.html)" -ForegroundColor Red
    exit 1
}
Write-Host "OFFLINE_ZERO_CDN=OK" -ForegroundColor Green

if ($VerifyOnly) {
    Write-Host "`nVERIFY_STATUS=PASSED" -ForegroundColor Green
    exit 0
}

Write-Host "`n=== 4. Publishing to GitHub ($RepoName) ===" -ForegroundColor Cyan
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw "git CLI is not installed or not in PATH." }
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw "GitHub CLI (gh) is not installed or not in PATH." }

$authRes = Invoke-NativeQuiet { gh auth status }
if ($authRes.ExitCode -ne 0) {
    throw "GitHub CLI is not authenticated. Run 'gh auth login' first."
}

Push-Location $root
try {
    if (-not (Test-Path -LiteralPath (Join-Path $root ".git"))) {
        & git init -b main
        if ($LASTEXITCODE -ne 0) {
            & git init
            & git checkout -B main
        }
    } else {
        & git checkout -B main
    }

    $owner = (& gh api user --jq ".login").Trim()
    if ([string]::IsNullOrWhiteSpace($owner)) { throw "Failed to query authenticated GitHub username." }

    $gitName = ((Invoke-NativeQuiet { git config user.name }).Output | Out-String).Trim()
    if ([string]::IsNullOrWhiteSpace($gitName)) { & git config user.name $owner }
    $gitEmail = ((Invoke-NativeQuiet { git config user.email }).Output | Out-String).Trim()
    if ([string]::IsNullOrWhiteSpace($gitEmail)) { & git config user.email "$owner@users.noreply.github.com" }

    & git add -A
    $hasHead = $false
    $headRes = Invoke-NativeQuiet { git rev-parse --verify HEAD }
    if ($headRes.ExitCode -eq 0) { $hasHead = $true }
    $statusOut = (& git status --porcelain)
    if (-not $hasHead -or $statusOut) {
        & git commit -m $CommitMessage
        if ($LASTEXITCODE -ne 0) { throw "git commit failed." }
    } else {
        Write-Host "Working tree clean; HEAD already committed." -ForegroundColor Gray
    }

    $repoFull = "$owner/$RepoName"
    $viewRes = Invoke-NativeQuiet { gh repo view $repoFull }
    if ($viewRes.ExitCode -ne 0) {
        $desc = "Offline 3D Switchgear Panel Studio (Schneider Electric EasyPact CVS 2024, IEC 60890 Thermal/Derating, CNC Drilling, AutoCAD DXF/JSON, Live AI Copilot)"
        & gh repo create $repoFull "--$Visibility" --source=. --remote=origin --push --description $desc
        if ($LASTEXITCODE -ne 0) { throw "gh repo create failed." }
    } else {
        $remoteUrl = "https://github.com/$repoFull.git"
        $originRes = Invoke-NativeQuiet { git remote get-url origin }
        $existingOrigin = ($originRes.Output | Out-String).Trim()
        if ($originRes.ExitCode -ne 0 -or [string]::IsNullOrWhiteSpace($existingOrigin)) {
            & git remote add origin $remoteUrl
        } else {
            & git remote set-url origin $remoteUrl
        }
        & git push -u origin main
        if ($LASTEXITCODE -ne 0) { throw "git push -u origin main failed." }
    }

    if ($EnablePages) {
        $pagesRes = Invoke-NativeQuiet { gh api -X POST "repos/$repoFull/pages" -f "source[branch]=main" -f "source[path]=/" }
        if ($pagesRes.ExitCode -ne 0) {
            $null = Invoke-NativeQuiet { gh api "repos/$repoFull/pages" }
        }
        Write-Host "PAGES_URL=https://$owner.github.io/$RepoName/" -ForegroundColor Cyan
    }

    Write-Host "GITHUB_URL=https://github.com/$repoFull" -ForegroundColor Green
    Write-Host "PUBLISH_STATUS=SUCCESS" -ForegroundColor Green
} finally {
    Pop-Location
}
