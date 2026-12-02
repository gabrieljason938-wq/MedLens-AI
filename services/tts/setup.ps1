$ErrorActionPreference = "Stop"
$uv = "$env:USERPROFILE\.local\bin\uv.exe"
if (-not (Test-Path $uv)) { $uv = "uv" }

$ttsDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$venvDir = Join-Path $ttsDir ".venv"

if (-not (Test-Path (Join-Path $venvDir "Scripts\python.exe"))) {
  & $uv venv --python 3.11 $venvDir
}

$py = Join-Path $venvDir "Scripts\python.exe"
$hasGpu = $false
try {
  $gpuOut = & nvidia-smi --query-gpu=name --format=csv,noheader 2>$null
  if ($gpuOut) { $hasGpu = $true }
} catch {}

if ($hasGpu) {
  & $uv pip install --python $py torch --index-url https://download.pytorch.org/whl/cu124
} else {
  & $uv pip install --python $py torch --index-url https://download.pytorch.org/whl/cpu
}

& $uv pip install --python $py -r (Join-Path $ttsDir "requirements.txt")
Write-Output "MedLens TTS environment setup complete."
