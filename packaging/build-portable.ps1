# ===========================================================================
#  Construye el ejecutable PORTABLE de Security Lab Studio (Windows)
#  Resultado: un unico .exe que lleva interfaz + motor. No instala nada.
#  Uso:  powershell -ExecutionPolicy Bypass -File packaging\build-portable.ps1
# ===========================================================================
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

Write-Host "==> 1/3  Compilando la interfaz (npm run build)..." -ForegroundColor Green
Push-Location "$root\app"
npm install
npm run build
Pop-Location

Write-Host "==> 2/3  Preparando PyInstaller e icono..." -ForegroundColor Green
Push-Location "$root\motor"
python -m pip install --quiet pyinstaller websockets pillow
python -c "from PIL import Image; Image.open(r'$root\app\public\logo.png').convert('RGBA').save(r'$root\packaging\logo.ico', sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])"

Write-Host "==> 3/3  Empaquetando el .exe (modo onefile)..." -ForegroundColor Green
# --add-data usa ';' como separador en Windows:  ORIGEN;DESTINO
$addData = @(
  "$root\app\dist;ui",
  "$root\packaging\wordlists;wordlists"
)
# Incrusta hashcat/hcx si estan presentes en packaging\tools\
if (Test-Path "$root\packaging\tools") { $addData += "$root\packaging\tools;tools" }

# onedir (carpeta portable): arranque rapido, hashcat (273MB) interno sin re-extraer.
$argsList = @("--noconfirm","--name","SecurityLabStudio",
  "--icon","$root\packaging\logo.ico","--collect-submodules","websockets",
  "--distpath","$root\dist-portable","--workpath","$root\.build","--specpath","$root\.build")
foreach ($d in $addData) { $argsList += @("--add-data", $d) }
$argsList += "engine.py"
python -m PyInstaller @argsList
Pop-Location

Write-Host ""
Write-Host "LISTO -> $root\dist-portable\SecurityLabStudio\SecurityLabStudio.exe" -ForegroundColor Cyan
Write-Host "Carpeta portable: copiala entera y ejecuta el .exe de dentro. Incluye hashcat." -ForegroundColor Cyan
Write-Host "Para captura real: ejecuta el motor en un nodo Linux y apunta ahi desde la UI (boton de ajustes)." -ForegroundColor Yellow
