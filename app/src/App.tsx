import { useEffect, useRef, useState } from 'react';
import { PIPELINE } from './data/pipeline';
import type { EngineEvent, StepId, StepStatus, WifiNetwork } from './contract/events';
import { StepCard } from './components/StepCard';
import { Icon, type IconName } from './components/Icon';
import { cn } from './lib/cn';
import { MotorClient, getMotorUrl, setMotorUrl, type MotorStatus } from './lib/motor';

const NAV: { icon: IconName; label: string; active?: boolean }[] = [
  { icon: 'Wifi', label: 'Auditoría WiFi', active: true },
  { icon: 'Radar', label: 'Red / Recon' },
  { icon: 'Shield', label: 'Web (ZAP/Burp)' },
  { icon: 'KeyRound', label: 'Crackeo' },
  { icon: 'Activity', label: 'Informes' },
];

type Statuses = Record<StepId, StepStatus>;
const initialStatuses = (): Statuses =>
  Object.fromEntries(PIPELINE.map((s) => [s.id, 'idle'])) as Statuses;

export default function App() {
  const [dark, setDark] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [statuses, setStatuses] = useState<Statuses>(initialStatuses);
  const [active, setActive] = useState<StepId | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [networks, setNetworks] = useState<WifiNetwork[]>([]);
  const [selectedBssid, setSelectedBssid] = useState<string | null>(null);
  const [hsReady, setHsReady] = useState(false);
  const [crack, setCrack] = useState<{ percent: number; speed: string; eta: string } | null>(null);
  const [password, setPassword] = useState<string | null>(null);
  const [wordlistName, setWordlistName] = useState<string>('por defecto (default.txt)');
  const [hashcatOk, setHashcatOk] = useState<boolean | null>(null);
  const [ifaces, setIfaces] = useState<string[]>(['wlan0']);
  const [selectedIface, setSelectedIface] = useState<string>('wlan0');
  const [ifacesSimulated, setIfacesSimulated] = useState(false);
  const [motorStatus, setMotorStatus] = useState<MotorStatus>('connecting');
  const [motorUrl, setMotorUrlState] = useState<string>(getMotorUrl());
  const timers = useRef<number[]>([]);
  const motor = useRef<MotorClient | null>(null);

  function onEvent(ev: EngineEvent) {
    if (ev.type === 'step.status') {
      setStatuses((s) => ({ ...s, [ev.step]: ev.status }));
      if (ev.status === 'running') setActive(ev.step);
    } else if (ev.type === 'command.exec') {
      setLog((l) => [...l, `$ ${ev.command}`]);
    } else if (ev.type === 'log.line') {
      setLog((l) => [...l, ev.text]);
    } else if (ev.type === 'scan.update') {
      setNetworks(ev.networks);
    } else if (ev.type === 'handshake.captured') {
      setHsReady(true);
    } else if (ev.type === 'wordlist.selected') {
      setWordlistName(ev.name);
    } else if (ev.type === 'tools.status') {
      setHashcatOk(ev.hashcat);
    } else if (ev.type === 'ifaces.list') {
      setIfaces(ev.interfaces.length ? ev.interfaces : ['wlan0']);
      setIfacesSimulated(ev.simulated);
      setSelectedIface((cur) => (ev.interfaces.includes(cur) ? cur : ev.interfaces[0] || 'wlan0'));
    } else if (ev.type === 'crack.progress') {
      setCrack({ percent: ev.percent, speed: ev.speed, eta: ev.eta });
    } else if (ev.type === 'crack.result') {
      setPassword(ev.found ? (ev.password ?? '(encontrada)') : null);
      setLog((l) => [...l, ev.found ? `✓ clave: ${ev.password}` : '✗ clave no encontrada']);
    } else if (ev.type === 'run.started') {
      setRunning(true);
    } else if (ev.type === 'run.finished') {
      setRunning(false);
      setActive(null);
    } else if (ev.type === 'error') {
      setLog((l) => [...l, `// error: ${ev.message}`]);
    }
  }

  // Conecta con el Motor (Python); reconecta si cambia la URL (nodo Linux).
  useEffect(() => {
    const client = new MotorClient(motorUrl, onEvent, setMotorStatus);
    client.connect();
    motor.current = client;
    return () => client.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [motorUrl]);

  function changeMotor() {
    const url = window.prompt(
      'URL del motor (nodo Linux o local):\nEj: ws://192.168.1.50:8765',
      motorUrl,
    );
    if (url && url.trim()) {
      const clean = url.trim();
      setMotorUrl(clean);
      setMotorUrlState(clean);
    }
  }

  function clearTimers() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }

  /** Inicia: usa el Motor real si está conectado; si no, simulación local. */
  function handleStart() {
    reset();
    if (motor.current?.online) {
      motor.current.send({ v: 1, type: 'cmd.start', ts: Date.now(), iface: selectedIface });
      return;
    }
    runLocalSimulation();
  }

  /** Simulación LOCAL (reserva): emite eventos del contrato como el motor. */
  function runLocalSimulation() {
    setRunning(true);
    let t = 0;
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms) as unknown as number);

    PIPELINE.forEach((step) => {
      at((t += 500), () => onEvent({ v: 1, type: 'command.exec', ts: Date.now(), step: step.id, command: step.command }));
      at((t += 100), () => onEvent({ v: 1, type: 'step.status', ts: Date.now(), step: step.id, status: 'running' }));
      at((t += 300), () => onEvent({ v: 1, type: 'log.line', ts: Date.now(), step: step.id, level: 'info', text: `[${step.id}] ${step.what}` }));
      at((t += 900), () => onEvent({ v: 1, type: 'step.status', ts: Date.now(), step: step.id, status: 'ok' }));
    });
    at((t += 400), () => onEvent({ v: 1, type: 'run.finished', ts: Date.now(), runId: 'sim', ok: true }));
  }

  function stop() {
    if (motor.current?.online) motor.current.send({ v: 1, type: 'cmd.stop', ts: Date.now() });
    clearTimers();
    setRunning(false);
    setActive(null);
    setLog((l) => [...l, '// detenido por el usuario']);
  }

  const online = motorStatus === 'online';

  // --- Flujo interactivo (motor): escanear -> elegir red -> handshake -> crackear
  function doScan() {
    if (!online) return runLocalSimulation();
    setNetworks([]);
    setSelectedBssid(null);
    setHsReady(false);
    setCrack(null);
    setPassword(null);
    motor.current!.send({ v: 1, type: 'cmd.scan', ts: Date.now(), iface: selectedIface });
  }

  function selectNetwork(n: WifiNetwork) {
    if (!online || running) return;
    setSelectedBssid(n.bssid);
    setHsReady(false);
    motor.current!.send({ v: 1, type: 'cmd.selectTarget', ts: Date.now(), bssid: n.bssid, channel: n.channel });
  }

  function captureHandshake() {
    if (!online) return;
    motor.current!.send({ v: 1, type: 'cmd.captureHandshake', ts: Date.now() });
  }

  function doCrack() {
    if (!online) return;
    setCrack(null);
    setPassword(null);
    motor.current!.send({ v: 1, type: 'cmd.crack', ts: Date.now(), wordlist: '', mode: 22000 });
  }

  function pickWordlist() {
    if (online) motor.current!.send({ v: 1, type: 'cmd.pickWordlist', ts: Date.now() });
  }

  function pickCapture() {
    if (online) {
      setCrack(null);
      setPassword(null);
      motor.current!.send({ v: 1, type: 'cmd.pickCapture', ts: Date.now() });
    }
  }

  // Al conectar con el motor, pregunta por hashcat y las interfaces WiFi.
  useEffect(() => {
    if (motorStatus === 'online') {
      motor.current?.send({ v: 1, type: 'cmd.tools', ts: Date.now() });
      motor.current?.send({ v: 1, type: 'cmd.listIfaces', ts: Date.now() });
    }
  }, [motorStatus]);

  function reset() {
    clearTimers();
    setStatuses(initialStatuses());
    setActive(null);
    setLog([]);
    setNetworks([]);
    setSelectedBssid(null);
    setHsReady(false);
    setCrack(null);
    setPassword(null);
    setRunning(false);
  }

  const done = PIPELINE.filter((s) => statuses[s.id] === 'ok').length;
  const progress = Math.round((done / PIPELINE.length) * 100);

  return (
    <div className={cn(dark && 'dark')}>
      <div className="flex h-screen flex-col bg-background text-foreground">
        {/* ---------- Barra superior ---------- */}
        <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-surface px-4">
          <img src="/logo.png" alt="Security Lab Studio" className="h-9 w-9 rounded-full ring-1 ring-ink/30" />
          <div className="leading-tight">
            <p className="text-sm font-bold">Security Lab Studio</p>
            <p className="text-[11px] text-secondary">Auditoría WiFi · entorno controlado</p>
          </div>
          <span className="ml-3 flex items-center gap-1.5 rounded-full border border-ink/30 bg-ink/10 px-2.5 py-1 text-xs font-semibold text-ink">
            <Icon name="Beaker" className="h-3.5 w-3.5" /> Modo Laboratorio
          </span>
          <span
            className={cn(
              'ml-auto flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold',
              motorStatus === 'online'
                ? 'border-ink/30 bg-ink/10 text-ink'
                : 'border-border bg-muted text-secondary',
            )}
            title={motorUrl}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', motorStatus === 'online' ? 'bg-ink' : 'bg-secondary')} />
            {motorStatus === 'online' ? 'Motor conectado' : motorStatus === 'connecting' ? 'Buscando motor…' : 'Simulación local'}
          </span>
          <button
            onClick={changeMotor}
            className="rounded-md border p-2 hover:bg-muted"
            title={`Configurar motor (${motorUrl})`}
          >
            <Icon name="Settings" className="h-4 w-4" />
          </button>
          <button
            onClick={() => setDark((v) => !v)}
            className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-muted"
          >
            {dark ? 'Claro' : 'Oscuro'}
          </button>
        </header>

        <div className="flex min-h-0 flex-1">
          {/* ---------- Barra lateral ---------- */}
          <aside className="hidden w-56 shrink-0 flex-col border-r bg-surface p-3 md:flex">
            <button className="mb-3 flex items-center justify-center gap-2 rounded-md bg-primary py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              <Icon name="Play" className="h-4 w-4" /> Nueva auditoría
            </button>
            <nav className="space-y-1">
              {NAV.map((n) => (
                <button
                  key={n.label}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm',
                    n.active ? 'bg-ink/10 font-semibold text-ink' : 'text-secondary hover:bg-muted',
                  )}
                >
                  <Icon name={n.icon} className="h-4 w-4" /> {n.label}
                </button>
              ))}
            </nav>
            <div className="mt-auto rounded-md border bg-background p-3 text-[11px] text-secondary">
              <Icon name="Lock" className="mb-1 h-4 w-4 text-ink" />
              Usa esta herramienta solo en redes propias o con permiso escrito.
            </div>
          </aside>

          {/* ---------- Centro ---------- */}
          <main className="min-w-0 flex-1 overflow-y-auto p-6">
            {!accepted ? (
              <ConsentGate onAccept={() => setAccepted(true)} />
            ) : (
              <div className="mx-auto max-w-3xl">
                <div className="mb-3">
                  <h1 className="text-xl font-bold">Pipeline de auditoría WiFi</h1>
                  <p className="text-sm text-secondary">
                    {online
                      ? '1) Escanea · 2) elige la red en la tabla · 3) captura handshake · 4) crackea.'
                      : 'Cada paso explica qué hace, el comando real y cómo defenderse.'}
                  </p>
                </div>

                <div className="mb-5 flex flex-wrap items-center gap-2">
                  {running ? (
                    <button onClick={stop} className="flex items-center gap-2 rounded-md bg-error px-4 py-2 text-sm font-semibold text-error-foreground">
                      <Icon name="Square" className="h-4 w-4" /> Detener
                    </button>
                  ) : online ? (
                    <>
                      <label className="flex items-center gap-1.5 rounded-md border bg-surface px-2 py-1.5 text-xs">
                        <Icon name="Usb" className="h-3.5 w-3.5 text-ink" />
                        <span className="text-secondary">Antena:</span>
                        <select
                          value={selectedIface}
                          onChange={(e) => setSelectedIface(e.target.value)}
                          className="bg-transparent font-mono font-semibold focus:outline-none"
                          title={ifacesSimulated ? 'Interfaces de ejemplo (en Windows no hay captura real)' : 'Interfaces WiFi detectadas'}
                        >
                          {ifaces.map((i) => (
                            <option key={i} value={i}>{i}</option>
                          ))}
                        </select>
                      </label>
                      <button onClick={doScan} className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                        <Icon name="Wifi" className="h-4 w-4" /> Escanear
                      </button>
                      <button
                        onClick={captureHandshake}
                        disabled={!selectedBssid}
                        className="flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-40"
                      >
                        <Icon name="Handshake" className="h-4 w-4" /> Capturar handshake
                      </button>
                      <button
                        onClick={doCrack}
                        disabled={!hsReady}
                        className="flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-40"
                      >
                        <Icon name="KeyRound" className="h-4 w-4" /> Crackear
                      </button>
                      <button onClick={handleStart} className="flex items-center gap-2 rounded-md border border-ink/30 px-3 py-2 text-xs font-semibold text-ink hover:bg-ink/10" title="Ejecuta todo el pipeline seguido">
                        <Icon name="Play" className="h-3.5 w-3.5" /> Auto
                      </button>
                    </>
                  ) : (
                    <button onClick={handleStart} className="flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
                      <Icon name="Play" className="h-4 w-4" /> Iniciar simulación
                    </button>
                  )}
                  <button onClick={reset} className="ml-auto rounded-md border p-2 hover:bg-muted" title="Reiniciar">
                    <Icon name="RotateCcw" className="h-4 w-4" />
                  </button>
                </div>

                {online && (
                  <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border bg-surface px-3 py-2 text-xs shadow-soft">
                    <Icon name="KeyRound" className="h-4 w-4 text-ink" />
                    <span className="font-semibold">Diccionario:</span>
                    <span className="max-w-[220px] truncate font-mono text-secondary" title={wordlistName}>{wordlistName}</span>
                    <button onClick={pickWordlist} className="rounded border px-2 py-1 font-medium hover:bg-muted">
                      Elegir…
                    </button>
                    <span className="mx-1 h-4 w-px bg-border" />
                    <button onClick={pickCapture} disabled={running} className="flex items-center gap-1 rounded border px-2 py-1 font-medium hover:bg-muted disabled:opacity-40">
                      <Icon name="Handshake" className="h-3.5 w-3.5" /> Abrir captura y crackear…
                    </button>
                    <span
                      className={cn('ml-auto flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold',
                        hashcatOk === true ? 'bg-ink/10 text-ink' : hashcatOk === false ? 'bg-error/10 text-error' : 'bg-muted text-secondary')}
                      title="Disponibilidad de hashcat en el motor"
                    >
                      <span className={cn('h-1.5 w-1.5 rounded-full', hashcatOk ? 'bg-ink' : 'bg-secondary')} />
                      hashcat {hashcatOk === true ? 'listo' : hashcatOk === false ? 'no incluido' : '…'}
                    </span>
                  </div>
                )}

                <div className="mb-5 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                </div>

                <div className="space-y-3">
                  {PIPELINE.map((step, i) => (
                    <div key={step.id} className="space-y-3">
                      <StepCard step={step} index={i} status={statuses[step.id]} active={active === step.id} />
                      {step.id === 'scan' && networks.length > 0 && (
                        <NetworksTable
                          networks={networks}
                          selectedBssid={selectedBssid}
                          selectable={online && !running}
                          onSelect={selectNetwork}
                        />
                      )}
                      {step.id === 'crack' && (crack || password) && (
                        <CrackPanel crack={crack} password={password} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </main>

          {/* ---------- Panel Asistente ---------- */}
          <aside className="hidden w-80 shrink-0 flex-col border-l bg-surface lg:flex">
            <div className="flex items-center gap-2 border-b p-4">
              <Icon name="Bot" className="h-5 w-5 text-ink" />
              <p className="text-sm font-semibold">Asistente / Consola</p>
            </div>
            <div className="scanline flex-1 overflow-y-auto bg-background p-3 font-mono text-xs leading-relaxed">
              {log.length === 0 ? (
                <p className="text-secondary">Pulsa “Iniciar simulación” para ver el flujo en vivo…</p>
              ) : (
                log.map((line, i) => (
                  <p key={i} className={cn(line.startsWith('$') ? 'text-ink' : line.startsWith('//') ? 'text-warning-ink' : 'text-foreground/80')}>
                    {line}
                  </p>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function NetworksTable({
  networks, selectedBssid, selectable, onSelect,
}: {
  networks: WifiNetwork[];
  selectedBssid: string | null;
  selectable: boolean;
  onSelect: (n: WifiNetwork) => void;
}) {
  const signalBars = (dbm: number) => (dbm >= -50 ? '▮▮▮▮' : dbm >= -60 ? '▮▮▮▯' : dbm >= -70 ? '▮▮▯▯' : '▮▯▯▯');
  return (
    <div className="ml-14 overflow-hidden rounded-md border bg-surface text-sm shadow-soft">
      <div className="flex items-center justify-between border-b bg-muted px-3 py-1.5 text-[11px] font-medium text-secondary">
        <span>{networks.length} redes detectadas</span>
        {selectable && <span className="text-ink">Haz clic en una red para elegir el objetivo</span>}
      </div>
      <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 border-b bg-muted/50 px-3 py-2 text-xs font-semibold text-secondary">
        <span>Red (ESSID / BSSID)</span><span>CH</span><span>Señal</span><span>Cifrado</span><span>Clientes</span>
      </div>
      {networks.map((n) => {
        const sel = n.bssid === selectedBssid;
        return (
          <button
            key={n.bssid}
            onClick={() => selectable && onSelect(n)}
            disabled={!selectable}
            className={cn(
              'grid w-full grid-cols-[1fr_auto_auto_auto_auto] items-center gap-2 border-b px-3 py-2 text-left last:border-0',
              selectable && 'cursor-pointer hover:bg-muted',
              sel && 'bg-ink/10 ring-1 ring-inset ring-ink/40',
            )}
          >
            <div className="min-w-0">
              <p className="truncate font-medium">
                {sel && <span className="mr-1 text-ink">●</span>}{n.essid}
              </p>
              <p className="truncate font-mono text-[11px] text-secondary">{n.bssid}{n.wps && ' · WPS'}</p>
            </div>
            <span className="font-mono text-xs">{n.channel}</span>
            <span className="font-mono text-xs text-ink" title={`${n.signal} dBm`}>{signalBars(n.signal)}</span>
            <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-semibold',
              n.encryption === 'WPA3' ? 'bg-ink/15 text-ink' : n.encryption === 'OPEN' ? 'bg-error/15 text-error' : 'bg-muted text-secondary')}>
              {n.encryption}
            </span>
            <span className="text-center font-mono text-xs">{n.clients}</span>
          </button>
        );
      })}
    </div>
  );
}

function CrackPanel({ crack, password }: { crack: { percent: number; speed: string; eta: string } | null; password: string | null }) {
  return (
    <div className="ml-14 rounded-md border bg-surface p-3 shadow-soft">
      {password ? (
        <div className="flex items-center gap-2 text-sm">
          <Icon name="KeyRound" className="h-4 w-4 text-ink" />
          <span className="font-semibold">Clave encontrada:</span>
          <code className="rounded bg-ink/10 px-2 py-0.5 font-mono text-ink">{password}</code>
        </div>
      ) : (
        <>
          <div className="mb-1.5 flex items-center justify-between text-xs text-secondary">
            <span>Progreso del crackeo</span>
            <span className="font-mono">{crack?.percent ?? 0}% · {crack?.speed ?? '—'} · ETA {crack?.eta ?? '—'}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary transition-all" style={{ width: `${crack?.percent ?? 0}%` }} />
          </div>
        </>
      )}
    </div>
  );
}

function ConsentGate({ onAccept }: { onAccept: () => void }) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-lg border bg-surface p-6 shadow-soft">
      <div className="mb-3 flex items-center gap-3">
        <img src="/logo.png" alt="Security Lab Studio" className="h-12 w-12 rounded-full ring-1 ring-ink/30" />
        <div>
          <h1 className="text-lg font-bold leading-tight">Security Lab Studio</h1>
          <p className="flex items-center gap-1 text-xs font-semibold text-ink">
            <Icon name="Beaker" className="h-3.5 w-3.5" /> Modo Laboratorio
          </p>
        </div>
      </div>
      <p className="text-sm text-secondary">
        Esta herramienta es solo para fines educativos y de defensa, en redes propias
        o con permiso escrito y explícito. Un ataque real a terceros es ilegal.
      </p>
      <label className="mt-4 flex cursor-pointer items-start gap-2 text-sm">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 accent-[rgb(var(--ink))]" />
        Confirmo que trabajo en un entorno controlado y autorizado.
      </label>
      <button
        disabled={!checked}
        onClick={onAccept}
        className="mt-5 w-full rounded-md bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-40"
      >
        Entrar al laboratorio
      </button>
    </div>
  );
}
