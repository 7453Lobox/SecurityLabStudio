import { useState } from 'react';
import type { StepStatus } from '../contract/events';
import type { StepInfo } from '../data/pipeline';
import { Icon, type IconName } from './Icon';
import { cn } from '../lib/cn';

const STATUS_META: Record<StepStatus, { icon: IconName; cls: string; label: string }> = {
  idle: { icon: 'CircleAlert', cls: 'text-secondary', label: 'En espera' },
  running: { icon: 'Loader', cls: 'text-ink', label: 'Ejecutando' },
  ok: { icon: 'CircleCheck', cls: 'text-ink', label: 'Completado' },
  warn: { icon: 'CircleAlert', cls: 'text-warning-ink', label: 'Atención' },
  error: { icon: 'CircleX', cls: 'text-error', label: 'Error' },
};

export function StepCard({
  step, status, index, active,
}: { step: StepInfo; status: StepStatus; index: number; active: boolean }) {
  const [open, setOpen] = useState(false);
  const s = STATUS_META[status];

  return (
    <div
      className={cn(
        'rounded-lg border bg-surface shadow-soft transition-all',
        active && 'ring-2 ring-ring shadow-glow',
      )}
    >
      <div className="flex items-start gap-4 p-4">
        <div
          className={cn(
            'grid h-11 w-11 shrink-0 place-items-center rounded-md border',
            status === 'running' ? 'bg-primary/10 animate-pulse-ring' : 'bg-muted',
          )}
        >
          <Icon name={step.icon as IconName} className="h-5 w-5 text-ink" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono text-secondary">{String(index + 1).padStart(2, '0')}</span>
            <h3 className="truncate font-semibold">{step.title}</h3>
            <span className={cn('ml-auto flex items-center gap-1 text-xs font-medium', s.cls)}>
              <Icon name={s.icon} className={cn('h-3.5 w-3.5', status === 'running' && 'animate-spin')} />
              {s.label}
            </span>
          </div>

          <p className="mt-1 text-sm text-secondary">{step.what}</p>

          <div className="mt-3 flex items-center gap-2 rounded-md bg-background px-3 py-2 font-mono text-xs text-foreground/80">
            <Icon name="Terminal" className="h-3.5 w-3.5 shrink-0 text-ink" />
            <code className="truncate">{step.command}</code>
          </div>

          <button
            onClick={() => setOpen((v) => !v)}
            className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-ink hover:underline"
          >
            <Icon name="ShieldCheck" className="h-3.5 w-3.5" />
            Cómo defenderse (Blue Team)
            <Icon name="ChevronDown" className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
          </button>

          {open && (
            <div className="mt-3 space-y-3 rounded-md border border-ink/20 bg-ink/5 p-3 text-sm">
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Icon name="CircleAlert" className="h-4 w-4 text-warning-ink" /> Riesgo
                </p>
                <p className="mt-0.5 text-secondary">{step.blueTeam.risk}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Icon name="Shield" className="h-4 w-4 text-ink" /> Defensas
                </p>
                <ul className="mt-1 space-y-1">
                  {step.blueTeam.defenses.map((d) => (
                    <li key={d} className="flex gap-2 text-secondary">
                      <span className="text-ink">•</span> {d}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <Icon name="Eye" className="h-4 w-4 text-ink" /> Detección
                </p>
                <p className="mt-0.5 text-secondary">{step.blueTeam.detect}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
