# ===========================================================================
#  Construye el INSTALADOR (Setup.exe) de Security Lab Studio (Windows)
#  Requiere que exista antes el portable (ejecuta build-portable.ps1 si falta).
#  Resultado: dist-portable\SecurityLabStudio-Setup.exe
#  Uso:  powershell -ExecutionPolicy Bypass -File packaging\build-installer.ps1
# ===========================================================================
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

$portableDir = "$root\dist-portable\SecurityLabStudio"
if (-not (Test-Path "$portableDir\SecurityLabStudio.exe")) {
  Write-Host "No existe el portable; lo construyo primero..." -ForegroundColor Yellow
  & "$PSScriptRoot\build-portable.ps1"
}

Write-Host "==> Empaquetando el Setup.exe (incrusta la carpeta onedir con hashcat)..." -ForegroundColor Green
python -m pip install --quiet pyinstaller
python -m PyInstaller --noconfirm --onefile --windowed `
  --name "SecurityLabStudio-Setup" `
  --icon "$root\packaging\logo.ico" `
  --add-data "$portableDir;payload" `
  --add-data "$root\packaging\logo.ico;." `
  --distpath "$root\dist-portable" `
  --workpath "$root\.build" `
  --specpath "$root\.build" `
  "$root\packaging\installer.py"

Write-Host ""
Write-Host "LISTO -> $root\dist-portable\SecurityLabStudio-Setup.exe" -ForegroundColor Cyan
Write-Host "Instala por usuario (sin admin) en %LOCALAPPDATA%\Programs, con accesos directos y desinstalador." -ForegroundColor Cyan
