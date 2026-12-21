[CmdletBinding(SupportsShouldProcess)]
param()

$ErrorActionPreference = "Stop"
$lingguaPython = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".venv/Scripts/python.exe"))
$lingguaListeners = @(Get-NetTCPConnection -State Listen -ErrorAction Stop |
    Where-Object LocalPort -eq 8765 |
    Select-Object -ExpandProperty OwningProcess -Unique)

if (-not $lingguaListeners.Count) {
    Write-Host "Linggua is already stopped (port 8765 is not listening)."
    return
}

$lingguaProcesses = foreach ($lingguaProcessId in $lingguaListeners) {
    $lingguaProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$lingguaProcessId"
    $lingguaParent = if ($lingguaProcess) {
        Get-CimInstance Win32_Process -Filter "ProcessId=$($lingguaProcess.ParentProcessId)"
    }
    $lingguaCommandPattern = '(?i)(?:^|\s)-m\s+uvicorn\s+linggua\.app:app(?:\s|$)'
    $lingguaPythonPattern = '^\s*"?' + [regex]::Escape($lingguaPython) + '"?(?:\s|$)'
    $lingguaOwnsProcess = @($lingguaProcess, $lingguaParent) | Where-Object {
        $_ -and $_.CommandLine -match $lingguaCommandPattern -and
        $_.CommandLine -match $lingguaPythonPattern
    }
    if (-not $lingguaProcess -or $lingguaProcess.CommandLine -notmatch $lingguaCommandPattern -or -not $lingguaOwnsProcess) {
        throw "Port 8765 belongs to a process that cannot be identified as this project's Linggua service (PID $lingguaProcessId). Nothing was stopped."
    }
    $lingguaProcess
}

foreach ($lingguaProcess in $lingguaProcesses) {
    if ($PSCmdlet.ShouldProcess("Linggua on port 8765 (PID $($lingguaProcess.ProcessId))", "Stop service")) {
        Stop-Process -Id $lingguaProcess.ProcessId
        Write-Host "Linggua stopped. Run Start-Linggua.ps1 to start it again."
    }
}
