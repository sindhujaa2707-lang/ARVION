## One-click run (Windows)

### Prerequisites (once)
- Install **Docker Desktop** and make sure it’s running.
- Install **Node.js 18+**.

### Start everything

Option A (double-click):
- Double-click `run.bat`

Option B (PowerShell):

```powershell
Set-Location 'C:\Niral'
.\run.ps1
```

What it does:
- Starts backend stack via Docker Compose (postgres/redis/backend/celery/ai-service)
- Seeds demo data
- Starts frontend on `http://localhost:3001` (in a separate terminal window)

### Stop everything

Option A (double-click):
- Double-click `stop.bat`

Option B (PowerShell):

```powershell
Set-Location 'C:\Niral'
.\stop.ps1
```

### URLs + demo logins
- Frontend: `http://localhost:3001`
- Backend docs: `http://localhost:8002/docs`

- Authority: `admin@arvion.demo` / `demo123`
- Company: `company@arvion.demo` / `demo123`

