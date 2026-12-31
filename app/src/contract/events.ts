/**
 * ============================================================================
 *  CONTRATO DE EVENTOS  —  Motor (Linux) <-> GUI (React / Win / Android)
 * ============================================================================
 *  Este archivo es la FUENTE DE VERDAD de la comunicacion. Es JSON puro, por
 *  WebSocket, AGNOSTICO de lenguaje: el motor puede escribirse en Node o
 *  Python; solo debe emitir/recibir estos mensajes.
 *
 *  Direccion:
 *    - ClientCommand : GUI  -> Motor   (el usuario pide algo)
 *    - EngineEvent   : Motor -> GUI    (el motor informa que ocurre)
 *
 *  Todo mensaje lleva: { v, type, ts, ... }  (v = version del contrato)
 * ============================================================================
 */

export const CONTRACT_VERSION = 1 as const;

/** Pasos del pipeline de auditoria WiFi (ids estables). */
export type StepId =
  | 'adapter'      // detectar y preparar la antena
  | 'monitor'      // activar modo monitor
  | 'scan'         // escanear redes/clientes
  | 'target'       // seleccionar objetivo (BSSID/canal)
  | 'handshake'    // capturar handshake WPA
  | 'deauth'       // forzar reconexion (controlado)
  | 'crack';       // crackear offline (hashcat)

export type StepStatus = 'idle' | 'running' | 'ok' | 'warn' | 'error';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** Red detectada durante el escaneo. */
export interface WifiNetwork {
  bssid: string;
  essid: string;
  channel: number;
  signal: number;      // dBm
  encryption: string;  // WPA2, WPA3, OPEN...
  clients: number;     // estaciones asociadas
  wps: boolean;
}

/* --------------------------- Motor -> GUI --------------------------------- */

export type EngineEvent =
  | { v: 1; type: 'run.started'; ts: number; runId: string }
  | { v: 1; type: 'run.finished'; ts: number; runId: string; ok: boolean }
  | { v: 1; type: 'step.status'; ts: number; step: StepId; status: StepStatus; detail?: string }
  | { v: 1; type: 'log.line'; ts: number; step: StepId; level: LogLevel; text: string }
  | { v: 1; type: 'command.exec'; ts: number; step: StepId; command: string } // comando real que se lanza (para mostrarlo)
  | { v: 1; type: 'scan.update'; ts: number; networks: WifiNetwork[] }
  | { v: 1; type: 'handshake.captured'; ts: number; bssid: string; file: string }
  | { v: 1; type: 'crack.progress'; ts: number; percent: number; speed: string; eta: string }
  | { v: 1; type: 'crack.result'; ts: number; found: boolean; password?: string }
  | { v: 1; type: 'wordlist.selected'; ts: number; path: string; name: string } // diccionario elegido
  | { v: 1; type: 'tools.status'; ts: number; hashcat: boolean; detail?: string } // hashcat disponible?
  | { v: 1; type: 'ifaces.list'; ts: number; interfaces: string[]; simulated: boolean } // interfaces WiFi
  | { v: 1; type: 'error'; ts: number; step?: StepId; message: string };

/* --------------------------- GUI -> Motor --------------------------------- */

export type ClientCommand =
  | { v: 1; type: 'cmd.start'; ts: number; iface?: string }
  | { v: 1; type: 'cmd.scan'; ts: number; iface?: string }
  | { v: 1; type: 'cmd.selectTarget'; ts: number; bssid: string; channel: number }
  | { v: 1; type: 'cmd.captureHandshake'; ts: number }
  | { v: 1; type: 'cmd.deauth'; ts: number; station?: string; packets: number } // packets con limite por defecto
  | { v: 1; type: 'cmd.crack'; ts: number; wordlist: string; mode: number }
  | { v: 1; type: 'cmd.pickWordlist'; ts: number }   // abre diálogo nativo para elegir diccionario
  | { v: 1; type: 'cmd.pickCapture'; ts: number }    // abre diálogo para elegir .cap/.hc22000 y crackear
  | { v: 1; type: 'cmd.uploadCapture'; ts: number; name: string; dataB64: string; wordlist?: string } // sube un .cap/.hc22000 desde el navegador y crackea
  | { v: 1; type: 'cmd.tools'; ts: number }          // pregunta si hashcat está disponible
  | { v: 1; type: 'cmd.listIfaces'; ts: number }     // pide la lista de interfaces WiFi
  | { v: 1; type: 'cmd.stop'; ts: number }
  | { v: 1; type: 'cmd.reset'; ts: number };

/** Helper para sellar mensajes con version y timestamp. */
export function stamp<T extends { type: string }>(msg: T): T & { v: 1; ts: number } {
  return { v: CONTRACT_VERSION, ts: Date.now(), ...msg };
}
