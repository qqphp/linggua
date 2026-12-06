$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

if (-not (Test-Path ".venv/Scripts/python.exe")) {
    python -m venv .venv
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
$lingguaPython = ".venv/Scripts/python.exe"
$dependencyStamp = ".venv/linggua-requirements"
$requirementsHash = (Get-FileHash requirements.txt).Hash
if (-not (Test-Path $dependencyStamp) -or (Get-Content $dependencyStamp -Raw).Trim() -ne $requirementsHash) {
    & $lingguaPython -m pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Set-Content -LiteralPath $dependencyStamp -Value $requirementsHash
}
if (-not (Test-Path "node_modules/.bin/vite.cmd")) {
    & npm ci
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
& npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host "灵瓜已准备启动，请在 Edge 打开 http://localhost:8765"
& $lingguaPython -m uvicorn linggua.app:app --host 127.0.0.1 --port 8765

