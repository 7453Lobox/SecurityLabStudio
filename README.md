# Security Lab Studio

Herramienta **educativa / Blue Team** de auditoría WiFi que automatiza el flujo
(aircrack-ng / hashcat) y lo **explica gráficamente** paso a paso. Cada ataque
muestra qué hace, el comando real y **cómo defenderse**.

> Uso exclusivo en redes propias o con permiso escrito, en entorno controlado.

## Arquitectura
- **Interfaz** (`app/`): React + Vite + TS + Tailwind. Pipeline visual + Blue Team.
- **Motor** (`motor/`): Python + WebSocket. Ejecuta las herramientas y emite eventos.
- **Contrato** común: `app/src/contract/events.ts` ↔ `motor/contract.py` (JSON agnóstico).

## hashcat incrustado (crackeo real, multiplataforma)
El crackeo es **real** con **hashcat incrustado** (la distribución oficial trae
`hashcat.exe` para Windows y `hashcat.bin` para Linux + kernels OpenCL). Coloca la
carpeta de hashcat en `packaging/tools/hashcat/` antes de empaquetar (no se versiona
por su tamaño, ~273 MB). En Windows usa tu GPU/CPU; probado recuperando una clave WPA
real (modo 22000). Diccionario pequeño por defecto en `packaging/wordlists/default.txt`;
el usuario puede elegir otro con el botón "Elegir…".

## Dos versiones (Windows)
**1) Portable** (carpeta, no instala nada — por el tamaño de hashcat es *onedir*):
```powershell
powershell -ExecutionPolicy Bypass -File packaging\build-portable.ps1
# -> dist-portable\SecurityLabStudio\  (copia la carpeta y ejecuta el .exe de dentro)
```
**2) Instalable** (`Setup.exe`, por usuario, sin admin; accesos directos + desinstalador):
```powershell
powershell -ExecutionPolicy Bypass -File packaging\build-installer.ps1
# -> dist-portable\SecurityLabStudio-Setup.exe
```
El Setup instala en `%LOCALAPPDATA%\Programs\SecurityLabStudio`, crea accesos en
Escritorio y Menú Inicio, y aparece en "Agregar o quitar programas".
Desinstala desde ahí o con `Uninstall.exe --uninstall`.

Doble clic en cualquiera: abre el navegador y arranca el motor en **simulación**
(en Windows no hay captura real: es limitación del SO, no del empaquetado).

## Captura real (nodo Linux)
La captura (modo monitor + inyección) necesita **Linux + root + antena compatible**.
Copia la carpeta `motor/` al Linux (Kali) y ejecuta el lanzador del nodo:
```bash
cd motor
chmod +x run-node.sh
sudo ./run-node.sh               # motor real en ws://IP:8765 (toda la LAN)
```
Desde la app en Windows, pulsa el botón de **ajustes** (engranaje) y apunta a
`ws://IP-DEL-LINUX:8765`. Guía paso a paso en `NODO-LINUX.txt`.
Requiere en el Linux: `aircrack-ng`, `hashcat` (y opcional `hcxtools`).

## Desarrollo
```bash
# Interfaz
cd app && npm install && npm run dev          # http://localhost:4200
# Motor (otra terminal)
cd motor && pip install -r requirements.txt
python engine.py --simulate --no-ui           # WS en :8765
```
Tests de los parsers del motor: `python motor/test_parsers.py`.

## Hoja de ruta
- [x] F1 Interfaz + contrato + pipeline visual + Blue Team
- [x] F2 Motor Python (simulado) por WebSocket
- [x] F3 `LinuxDriver` real (airmon/airodump/aireplay/hashcat) + tabla de redes + progreso
- [x] F4 Portable `.exe` + **instalable `Setup.exe`** (UI + motor) + nodo Linux para captura
- [x] F5 Crackeo REAL con hashcat incrustado (Windows probado, modo 22000) + selección
      de red interactiva + selector de diccionario (diálogo nativo) + abrir captura.
      Falta: validar `LinuxDriver` real en Linux con antena; hcxpcapngtool para `.cap`.
- [ ] F6 Capa Web (OWASP ZAP + "Abrir en Burp"), recon (nmap)
- [ ] F7 Android (Capacitor) como mando del nodo Linux; informes exportables
