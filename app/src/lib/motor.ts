import type { ClientCommand, EngineEvent } from '../contract/events';

export type MotorStatus = 'connecting' | 'online' | 'offline';

/**
 * Cliente del Motor (Python) por WebSocket. Habla el contrato de eventos.
 * Si no logra conectar, el estado queda 'offline' y la GUI usa su
 * simulación local como reserva.
 */
export class MotorClient {
  private ws: WebSocket | null = null;
  private url: string;
  private onEvent: (ev: EngineEvent) => void;
  private onStatus: (s: MotorStatus) => void;

  constructor(url: string, onEvent: (ev: EngineEvent) => void, onStatus: (s: MotorStatus) => void) {
    this.url = url;
    this.onEvent = onEvent;
    this.onStatus = onStatus;
  }

  connect(): void {
    this.onStatus('connecting');
    try {
      this.ws = new WebSocket(this.url);
    } catch {
      this.onStatus('offline');
      return;
    }
    this.ws.onopen = () => this.onStatus('online');
    this.ws.onclose = () => this.onStatus('offline');
    this.ws.onerror = () => this.onStatus('offline');
    this.ws.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data) as EngineEvent;
        if (data && (data as { v?: number }).v === 1) this.onEvent(data);
      } catch {
        /* ignora mensajes no-JSON */
      }
    };
  }

  get online(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  send(cmd: ClientCommand): boolean {
    if (!this.online) return false;
    this.ws!.send(JSON.stringify(cmd));
    return true;
  }

  close(): void {
    this.ws?.close();
    this.ws = null;
  }
}

/** Por defecto apunta al mismo host que sirve la UI (útil cuando el .exe la sirve),
 *  o a 127.0.0.1 en desarrollo. Se puede sobreescribir (nodo Linux) y se guarda. */
function defaultMotorUrl(): string {
  const host =
    (typeof location !== 'undefined' && location.hostname && location.hostname !== '')
      ? location.hostname
      : '127.0.0.1';
  // El motor (.exe) puede pasar el puerto real del WebSocket por ?ws=PORT.
  let port = '8765';
  try {
    const q = new URLSearchParams(location.search).get('ws');
    if (q && /^\d+$/.test(q)) port = q;
  } catch {
    /* ignore */
  }
  return `ws://${host}:${port}`;
}

const STORAGE_KEY = 'sls.motorUrl';

export function getMotorUrl(): string {
  // Prioridad: override guardado por el usuario (p.ej. nodo Linux) > por defecto.
  try {
    return localStorage.getItem(STORAGE_KEY) || defaultMotorUrl();
  } catch {
    return defaultMotorUrl();
  }
}

export function setMotorUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, url);
  } catch {
    /* ignore */
  }
}

export const DEFAULT_MOTOR_URL = defaultMotorUrl();
