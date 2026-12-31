# Motor — Security Lab Studio (Python)

Servidor WebSocket que ejecuta el pipeline de auditoría y habla el **contrato de
eventos** con la GUI (`app/src/contract/events.ts` ↔ `contract.py`).

## Requisitos
- Python 3.10+
- `pip install -r requirements.txt`  (solo `websockets`)

## Uso
```bash
# Modo simulación (cualquier SO, sin hardware) — para desarrollar la GUI:
python engine.py --simulate

# Modo real (solo Linux con root y antena compatible) — esqueleto:
python engine.py

# Opciones:
python engine.py --simulate --host 0.0.0.0 --port 8765
```
Por defecto escucha en `ws://127.0.0.1:8765`, que es a donde apunta la GUI.
Levanta primero el motor y luego abre la GUI: verás **“Motor conectado”**.

## Archivos
- `contract.py` — espejo Python del contrato de eventos (mantener en sincronía con el .ts).
- `drivers.py`  — `SimulatedDriver` (datos ficticios) y `LinuxDriver` (comandos reales, esqueleto).
- `engine.py`   — servidor WebSocket, sesiones y despacho de comandos.

## Portar a Linux (Fase siguiente)
Completar `LinuxDriver.run()` paso a paso con `self._sh(emit, step, cmd)`:
`airmon-ng` → `airodump-ng` (parsear CSV a `scan.update`) → captura handshake →
`aireplay-ng --deauth` (con límite) → `hcxpcapngtool` → `hashcat -m 22000`
(parsear progreso a `crack.progress`).

> Uso exclusivo en redes propias o con permiso escrito, en entorno controlado.
