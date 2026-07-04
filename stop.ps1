$ErrorActionPreference = "Stop"

function Write-Info($msg) { Write-Host "[Arvion] $msg" -ForegroundColor Cyan }

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Info "Stopping Docker services..."
docker compose down

Write-Info "Stopping any process using port 3001 (if running)..."
try {
  $lines = netstat -ano | Select-String ":3001" | ForEach-Object { $_.ToString() }
  $pids = @()
  foreach ($l in $lines) {
    $parts = ($l -split "\s+") | Where-Object { $_ -ne "" }
    if ($parts.Length -ge 5) { $pids += $parts[-1] }
  }
  $pids = $pids | Sort-Object -Unique
  foreach ($pid in $pids) {
    if ($pid -match "^\d+$") {
      try { taskkill /PID $pid /F | Out-Null } catch {}
    }
  }
} catch {}

Write-Info "Done."

