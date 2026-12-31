"""
============================================================================
 MOTOR — Security Lab Studio
============================================================================
 Servidor WebSocket que habla el CONTRATO (contract.py) con la GUI.
 - Recibe ClientCommand (cmd.start, cmd.stop, cmd.reset…).
 - Emite EngineEvent (step.status, log.line, scan.update…).

 Uso:
   python engine.py --simulate          # sin hardware (Windows/Linux/Mac)
   python engine.py                      # intenta driver real de Linux
   python engine.py --host 0.0.0.0 --port 8765

 Requisitos: pip install -r requirements.txt   (websockets)
 Uso exclusivo en entorno controlado y autorizado.
============================================================================
"""
from __future__ import annotations

import argparse
import asyncio
import functools
import http.server
import json
import os
import socket
import socketserver
import sys
import threading
import uuid
import webbrowser

import contract as C
from drivers import LinuxDriver, SimulatedDriver, WindowsDriver

try:
    import websockets
except ImportError:  # pragma: no cover
    raise SystemExit("Falta 'websockets'. Instala con: pip install -r requirements.txt")


def free_port(host: str, preferred: int) -> int:
    """Devuelve el puerto 'preferred' si está libre; si no, uno libre cualquiera."""
    for port in (preferred, 0):
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            s.bind((host, port))
            got = s.getsockname()[1]
            s.close()
            return got
        except OSError:
            continue
    return preferred


def ui_dir() -> str | None:
    """Carpeta de la interfaz compilada. Funciona congelado (PyInstaller) y en dev."""
    base = getattr(sys, "_MEIPASS", None)
    if base:
        cand = os.path.join(base, "ui")
        return cand if os.path.isdir(cand) else None
    cand = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "app", "dist")
    cand = os.path.normpath(cand)
    return cand if os.path.isdir(cand) else None


def start_ui_server(host: str, port: int, directory: str) -> None:
    """Sirve la UI compilada por HTTP en un hilo (no bloquea el asyncio del motor)."""
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=directory)

    class Quiet(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

        def log_message(self, *_a):  # noqa: D401
            pass

    httpd = Quiet((host, port), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    print(f"[ui] interfaz servida en http://{host}:{port}")


class Session:
    """Una conexion GUI. Cada sesion tiene su propio driver y run cancelable."""

    def __init__(self, ws, driver_factory):
        self.ws = ws
        self.driver = driver_factory()
        self.task: asyncio.Task | None = None

    async def emit(self, event: dict) -> None:
        await self.ws.send(json.dumps(event))

    async def handle(self, msg: dict) -> None:
        t = msg.get("type")
        d = self.driver
        if t == "cmd.start":
            await self._run(lambda: d.run_auto(self.emit, msg.get("iface") or "wlan0"))
        elif t == "cmd.scan":
            await self._run(lambda: d.prepare_and_scan(self.emit, msg.get("iface") or "wlan0"))
        elif t == "cmd.selectTarget":
            await self._run(lambda: d.select_target(self.emit, msg.get("bssid", ""), int(msg.get("channel", 0))))
        elif t == "cmd.captureHandshake":
            await self._run(lambda: d.capture_and_deauth(self.emit))
        elif t == "cmd.deauth":
            await self._run(lambda: d.capture_and_deauth(self.emit, msg.get("station"), int(msg.get("packets", 5))))
        elif t == "cmd.crack":
            await self._run(lambda: d.crack(self.emit, msg.get("wordlist") or "", int(msg.get("mode", 22000))))
        elif t == "cmd.pickWordlist":
            await d.pick_wordlist(self.emit)
        elif t == "cmd.pickCapture":
            await self._run(lambda: d.pick_capture(self.emit))
        elif t == "cmd.uploadCapture":
            await self._run(lambda: self._crack_upload(d, msg))
        elif t == "cmd.tools":
            await d.tools_status(self.emit)
        elif t == "cmd.listIfaces":
            await d.list_ifaces(self.emit)
        elif t in ("cmd.stop", "cmd.reset"):
            await self.stop()

    async def _crack_upload(self, d, msg: dict) -> None:
        """Guarda un .cap/.hc22000 subido desde el navegador (base64) y lo crackea."""
        import base64
        import tempfile
        name = os.path.basename(str(msg.get("name") or "captura.hc22000")) or "captura.hc22000"
        try:
            data = base64.b64decode(str(msg.get("dataB64") or ""))
        except Exception:  # noqa: BLE001
            await self.emit(C.ev_error("Archivo subido inválido.", "crack"))
            return
        if not data:
            await self.emit(C.ev_error("El archivo subido está vacío.", "crack"))
            return
        updir = tempfile.mkdtemp(prefix="sls_up_")
        path = os.path.join(updir, name)
        try:
            with open(path, "wb") as fh:
                fh.write(data)
        except OSError as exc:
            await self.emit(C.ev_error(f"No se pudo guardar el archivo: {exc}", "crack"))
            return
        await self.emit(C.ev_log("crack", f"Archivo recibido: {name} ({len(data)} bytes)."))
        await d.crack_file(self.emit, path, str(msg.get("wordlist") or d.wordlist or ""))

    async def _run(self, make_coro) -> None:
        """Lanza una accion del driver como tarea cancelable, con run.started/finished."""
        await self.stop()
        self.driver.arm()
        run_id = uuid.uuid4().hex[:8]
        await self.emit(C.ev_run_started(run_id))

        async def runner():
            ok = True
            try:
                await make_coro()
            except asyncio.CancelledError:
                await self.emit(C.ev_log("adapter", "// run cancelado", "warn"))
                ok = False
                raise
            except Exception as exc:  # noqa: BLE001
                await self.emit(C.ev_error(f"Fallo del motor: {exc}"))
                ok = False
            finally:
                await self.emit(C.ev_run_finished(run_id, ok))

        self.task = asyncio.create_task(runner())

    async def stop(self) -> None:
        await self.driver.stop()
        if self.task and not self.task.done():
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        self.task = None


async def serve(host: str, port: int, driver_factory) -> None:
    print(f"[motor] driver = {driver_factory().name}")
    print(f"[motor] escuchando en ws://{host}:{port}")

    async def on_conn(ws):
        session = Session(ws, driver_factory)
        print("[motor] GUI conectada")
        try:
            async for raw in ws:
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                await session.handle(msg)
        finally:
            await session.stop()
            print("[motor] GUI desconectada")

    async with websockets.serve(on_conn, host, port):
        await asyncio.Future()  # corre para siempre


def main() -> None:
    ap = argparse.ArgumentParser(description="Motor de Security Lab Studio")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8765, help="puerto WebSocket del motor")
    ap.add_argument("--ui-port", type=int, default=8080, help="puerto HTTP de la interfaz")
    ap.add_argument("--simulate", action="store_true", help="no usar hardware real")
    ap.add_argument("--no-ui", action="store_true", help="no servir la interfaz")
    ap.add_argument("--no-browser", action="store_true", help="no abrir el navegador")
    args = ap.parse_args()

    # Selección de driver:
    #   --simulate        -> simulación pura (sin tocar hardware ni hashcat).
    #   Linux             -> LinuxDriver (captura + crackeo reales).
    #   Windows/otros     -> WindowsDriver (captura simulada + crackeo REAL con hashcat).
    if args.simulate:
        driver_factory = SimulatedDriver
    elif sys.platform.startswith("linux"):
        driver_factory = LinuxDriver
    else:
        driver_factory = WindowsDriver

    # Puertos libres (evita fallos si algo ocupa 8080/8765).
    ws_port = free_port(args.host, args.port)

    if not args.no_ui:
        d = ui_dir()
        if d:
            ui_port = free_port(args.host, args.ui_port)
            start_ui_server(args.host, ui_port, d)
            if not args.no_browser:
                # Pasa el puerto real del WebSocket a la interfaz por la URL.
                webbrowser.open(f"http://{args.host}:{ui_port}/?ws={ws_port}")
        else:
            print("[ui] aviso: no encuentro la UI compilada (app/dist). Usa 'npm run build'.")

    try:
        asyncio.run(serve(args.host, ws_port, driver_factory))
    except KeyboardInterrupt:
        print("\n[motor] detenido")


if __name__ == "__main__":
    main()
