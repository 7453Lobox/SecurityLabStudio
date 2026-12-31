import {
  Usb, Radar, Wifi, Crosshair, Zap, KeyRound, Shield, ShieldCheck,
  Eye, Terminal, Play, Square, RotateCcw, ChevronDown, Activity,
  CircleCheck, CircleAlert, CircleX, Loader, Bot, Beaker, Lock,
  Handshake, Settings, Upload, type LucideProps,
} from 'lucide-react';

const MAP = {
  Usb, Radar, Wifi, Crosshair, Zap, KeyRound, Shield, ShieldCheck,
  Eye, Terminal, Play, Square, RotateCcw, ChevronDown, Activity,
  CircleCheck, CircleAlert, CircleX, Loader, Bot, Beaker, Lock, Handshake, Settings, Upload,
} as const;

export type IconName = keyof typeof MAP;

export function Icon({ name, ...props }: { name: IconName } & LucideProps) {
  const C = MAP[name] ?? Activity;
  return <C {...props} />;
}
