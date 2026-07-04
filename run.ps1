$ErrorActionPreference = "Stop"

function Write-Info($msg) { Write-Host "[Arvion] $msg" -ForegroundColor Cyan }
function Write-Warn($msg) { Write-Host "[Arvion] $msg" -ForegroundColor Yellow }

Write-Info "Starting Arvion..."

# Ensure we're running from repo root (folder containing docker-compose.yml)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

# Check Docker is running
try {
  docker info | Out-Null
} catch {
  Write-Warn "Docker doesn't seem to be running. Start Docker Desktop, then re-run."
  throw
}

Write-Info "Starting backend services (Docker Compose)..."
docker compose up -d --build postgres redis backend celery_worker celery_beat ai-service

Write-Info "Seeding demo data..."
docker compose exec backend python scripts/seed.py

Write-Info "Freeing port 3001 (if in use)..."
# Stop docker frontend if it happens to be running
try { docker compose stop frontend | Out-Null } catch {}
# Kill any process listening on 3001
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

Write-Info "Starting frontend (Next.js) on http://localhost:3001 ..."
$frontendPath = Join-Path $root "frontend"
$logPath = Join-Path $root "frontend-dev.log"

# Wait up to 10s for port 3001 to be free
for ($i = 0; $i -lt 10; $i++) {
  $inUse = $false
  try {
    $inUse = (netstat -ano | Select-String ":3001\\s+.*LISTENING").Length -gt 0
  } catch {}
  if (-not $inUse) { break }
  Start-Sleep -Seconds 1
}

# IMPORTANT: single-quoted here-string so $env isn't expanded by this script.
$cmd = @'
Set-Location "__FRONTEND_PATH__"
$env:NEXT_PUBLIC_API_URL="http://localhost:8002"
Write-Host "[Arvion] NEXT_PUBLIC_API_URL=$env:NEXT_PUBLIC_API_URL"
Write-Host "[Arvion] Logging to: __LOG_PATH__"
npm install
npm run dev -- -p 3001 2>&1 | Tee-Object -FilePath "__LOG_PATH__"
'@
$cmd = $cmd.Replace("__FRONTEND_PATH__", $frontendPath).Replace("__LOG_PATH__", $logPath)

# Launch frontend in a separate PowerShell window so this script can finish.
Start-Process -FilePath "powershell.exe" -ArgumentList @(
  "-NoExit",
  "-ExecutionPolicy", "Bypass",
  "-Command", $cmd
)

Start-Sleep -Seconds 2
Write-Info "Opening browser..."
Start-Process "http://localhost:3001/login"

Write-Info "Done."

