#!/usr/bin/env bash
# ===========================================================================
#  NODO LINUX de captura — Security Lab Studio
# ===========================================================================
#  Arranca el MOTOR con el driver real (captura WiFi + crackeo) y lo expone
#  a la red local por WebSocket, para que la interfaz (Windows/Android) se
#  conecte apuntando a  ws://IP-DE-ESTE-LINUX:8765
#
#  USO EXCLUSIVO en redes propias o con permiso escrito, en entorno aislado.
#  Requiere: Linux (Kali recomendado), root, y una antena compatible.
#
#  Uso:
#    chmod +x run-node.sh
#    sudo ./run-node.sh
# ===========================================================================
set -e
cd "$(dirname "$0")"

if [ "$(id -u)" -ne 0 ]; then
  echo "[!] Ejecuta con sudo (el modo monitor necesita root):  sudo ./run-node.sh"
  exit 1
fi

# Python + websockets
command -v python3 >/dev/null || { echo "[!] Falta python3"; exit 1; }
if ! python3 -c "import websockets" 2>/dev/null; then
  echo "[*] Instalando dependencia 'websockets'..."
  pip3 install websockets || python3 -m pip install websockets
fi

# Herramientas de auditoria (aviso si faltan)
faltan=""
for t in airmon-ng airodump-ng aireplay-ng aircrack-ng; do
  command -v "$t" >/dev/null || faltan="$faltan $t"
done
if [ -n "$faltan" ]; then echo "[!] Faltan (instala 'aircrack-ng'):$faltan"; fi
command -v hashcat >/dev/null || echo "[!] Falta 'hashcat' (apt install hashcat) para crackeo en el nodo."
command -v hcxpcapngtool >/dev/null || echo "[i] Opcional: 'hcxtools' para convertir .cap."

IP=$(hostname -I 2>/dev/null | awk '{print $1}')
echo ""
echo "============================================================"
echo "  Motor (captura real) escuchando en:  ws://${IP:-<tu-ip>}:8765"
echo "  En la app (Windows/Android): boton de ajustes -> esa URL"
echo "  Ctrl+C para detener."
echo "============================================================"
echo ""

# --no-ui: este nodo solo es el motor; la interfaz va en el otro equipo.
# --host 0.0.0.0: accesible desde la LAN.
exec python3 engine.py --no-ui --host 0.0.0.0 --port 8765 "$@"
