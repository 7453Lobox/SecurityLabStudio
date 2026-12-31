"""
============================================================================
 CONTRATO DE EVENTOS (lado Python)  —  espejo de app/src/contract/events.ts
============================================================================
 Debe mantenerse EN SINCRONIA con el TypeScript. Misma version, mismos tipos.
 El motor emite EngineEvent y recibe ClientCommand, todo JSON por WebSocket.
============================================================================
"""
from __future__ import annotations

import time
from typing import Any, Literal

CONTRACT_VERSION = 1

StepId = Literal[
    "adapter", "monitor", "scan", "target", "handshake", "deauth", "crack"
]
StepStatus = Literal["idle", "running", "ok", "warn", "error"]
LogLevel = Literal["debug", "info", "warn", "error"]

# Orden canonico del pipeline.
PIPELINE_STEPS: list[StepId] = [
    "adapter", "monitor", "scan", "target", "handshake", "deauth", "crack",
]


def _now() -> int:
    return int(time.time() * 1000)


# --------------------------- Motor -> GUI (EngineEvent) ---------------------

def ev_run_started(run_id: str) -> dict[str, Any]:
    return {"v": 1, "type": "run.started", "ts": _now(), "runId": run_id}


def ev_run_finished(run_id: str, ok: bool) -> dict[str, Any]:
    return {"v": 1, "type": "run.finished", "ts": _now(), "runId": run_id, "ok": ok}


def ev_step_status(step: StepId, status: StepStatus, detail: str | None = None) -> dict[str, Any]:
    msg: dict[str, Any] = {"v": 1, "type": "step.status", "ts": _now(), "step": step, "status": status}
    if detail is not None:
        msg["detail"] = detail
    return msg


def ev_command_exec(step: StepId, command: str) -> dict[str, Any]:
    return {"v": 1, "type": "command.exec", "ts": _now(), "step": step, "command": command}


def ev_log(step: StepId, text: str, level: LogLevel = "info") -> dict[str, Any]:
    return {"v": 1, "type": "log.line", "ts": _now(), "step": step, "level": level, "text": text}


def ev_scan_update(networks: list[dict[str, Any]]) -> dict[str, Any]:
    return {"v": 1, "type": "scan.update", "ts": _now(), "networks": networks}


def ev_handshake(bssid: str, file: str) -> dict[str, Any]:
    return {"v": 1, "type": "handshake.captured", "ts": _now(), "bssid": bssid, "file": file}


def ev_crack_progress(percent: float, speed: str, eta: str) -> dict[str, Any]:
    return {"v": 1, "type": "crack.progress", "ts": _now(), "percent": percent, "speed": speed, "eta": eta}


def ev_crack_result(found: bool, password: str | None = None) -> dict[str, Any]:
    msg: dict[str, Any] = {"v": 1, "type": "crack.result", "ts": _now(), "found": found}
    if password is not None:
        msg["password"] = password
    return msg


def ev_wordlist_selected(path: str, name: str) -> dict[str, Any]:
    return {"v": 1, "type": "wordlist.selected", "ts": _now(), "path": path, "name": name}


def ev_tools_status(hashcat: bool, detail: str | None = None) -> dict[str, Any]:
    msg: dict[str, Any] = {"v": 1, "type": "tools.status", "ts": _now(), "hashcat": hashcat}
    if detail is not None:
        msg["detail"] = detail
    return msg


def ev_ifaces_list(interfaces: list[str], simulated: bool) -> dict[str, Any]:
    return {"v": 1, "type": "ifaces.list", "ts": _now(),
            "interfaces": interfaces, "simulated": simulated}


def ev_error(message: str, step: StepId | None = None) -> dict[str, Any]:
    msg: dict[str, Any] = {"v": 1, "type": "error", "ts": _now(), "message": message}
    if step is not None:
        msg["step"] = step
    return msg
