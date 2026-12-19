param(
  [switch]$DryRun,
  [switch]$SkipPosters
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

Write-Host '=== [1/5] Sync local archive data ===' -ForegroundColor Cyan
py scripts/sync.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $SkipPosters) {
  Write-Host '=== [2/5] Fetch multi-source WebP posters ===' -ForegroundColor Cyan
  py scripts/fetch_posters.py
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  py scripts/sync.py
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} else {
  Write-Host '=== [2/5] Skipped poster fetch ===' -ForegroundColor DarkGray
}

Write-Host '=== [3/5] Privacy & integrity audit (pre-build) ===' -ForegroundColor Cyan
py scripts/privacy_audit.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host '=== [4/5] Build production bundle ===' -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

py scripts/privacy_audit.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if ($DryRun) {
  Write-Host '=== [5/5] DryRun complete (no git commit/push) ===' -ForegroundColor Green
  exit 0
}

Write-Host '=== [5/5] Commit & push to origin main ===' -ForegroundColor Cyan
git status -s
git add -A
$stamp = Get-Date -Format 'yyyy-MM-dd HH:mm'
git commit -m "chore(archive): sync cerulean reel snapshot ($stamp)"
if ($LASTEXITCODE -ne 0) {
  Write-Host 'No changes to commit or commit skipped.' -ForegroundColor Yellow
  exit 0
}
git push origin main
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host 'Published to GitHub Pages pipeline!' -ForegroundColor Green
