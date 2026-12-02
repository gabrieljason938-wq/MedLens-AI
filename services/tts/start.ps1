$ErrorActionPreference = "Stop"
$ttsDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$py = Join-Path $ttsDir ".venv\Scripts\python.exe"
if (-not (Test-Path $py)) {
  & (Join-Path $ttsDir "setup.ps1")
}
Set-Location $ttsDir
& $py app.py
