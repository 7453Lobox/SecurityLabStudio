# Security Lab Studio — Frontend (Fase 1)

Interfaz de estudio para auditoría WiFi, estilo Compuphone Studio. Herramienta
**educativa / Blue Team**: cada paso del ataque explica qué hace, el comando real
y **cómo defenderse**.

## Stack
React + Vite + TypeScript + Tailwind + lucide-react.

## Comandos
```bash
npm install
npm run dev      # http://localhost:4200
npm run build
```

## Estructura clave
- `src/contract/events.ts` — **Contrato de eventos** Motor↔GUI (JSON por WebSocket,
  agnóstico de lenguaje). Fuente de verdad de la comunicación.
- `src/data/pipeline.ts` — Pasos del pipeline + fichas **Blue Team** (defensa).
- `src/components/StepCard.tsx` — Tarjeta visual de cada paso.
- `src/App.tsx` — Cascarón (barra superior + lateral + Asistente) + motor **simulado**.

## Estado
Fase 1 completa: interfaz + contrato + simulación. El motor real (Linux) aún no
existe; `App.tsx` emite eventos simulados que cumplen el contrato, listos para
sustituir por un WebSocket real.

> Uso exclusivo en redes propias o con permiso escrito, en entorno controlado.
