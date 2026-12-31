import type { StepId } from '../contract/events';

export interface BlueTeam {
  risk: string;        // por que es peligroso
  defenses: string[];  // como defenderse
  detect: string;      // como detectarlo
}

export interface StepInfo {
  id: StepId;
  icon: string;        // nombre de icono lucide
  title: string;
  what: string;        // que hace (lenguaje llano)
  command: string;     // comando real de ejemplo
  blueTeam: BlueTeam;
}

/**
 * Definicion de cada paso del pipeline. Cada ataque incluye SIEMPRE su
 * ficha Blue Team: esto es un requisito del proyecto (herramienta de estudio).
 */
export const PIPELINE: StepInfo[] = [
  {
    id: 'adapter',
    icon: 'Usb',
    title: 'Antena / Adaptador',
    what: 'Detecta la tarjeta WiFi y comprueba que su chipset admite modo monitor e inyeccion.',
    command: 'airmon-ng',
    blueTeam: {
      risk: 'Un adaptador compatible permite escuchar e inyectar trafico 802.11.',
      defenses: ['Control de dispositivos USB en equipos corporativos', 'Concienciar sobre adaptadores no autorizados'],
      detect: 'Inventario de hardware y politicas de puertos USB.',
    },
  },
  {
    id: 'monitor',
    icon: 'Radar',
    title: 'Modo Monitor',
    what: 'Pone la antena a escuchar TODO el trafico del aire, no solo el de tu red.',
    command: 'sudo airmon-ng start wlan0',
    blueTeam: {
      risk: 'El modo monitor es pasivo: no deja rastro en el router. No se puede impedir desde la red.',
      defenses: ['Asumir que el medio radio es publico', 'Cifrado fuerte de extremo a extremo (WPA3, VPN)'],
      detect: 'No es detectable a nivel de red; se mitiga, no se bloquea.',
    },
  },
  {
    id: 'scan',
    icon: 'Wifi',
    title: 'Escaneo',
    what: 'Lista redes cercanas y sus clientes: BSSID, canal, cifrado, senal y WPS.',
    command: 'sudo airodump-ng wlan0mon',
    blueTeam: {
      risk: 'Revela tu SSID, cifrado y clientes. Ocultar el SSID NO protege (se ve igual).',
      defenses: ['No confiar en SSID oculto', 'Reducir potencia de emision al area necesaria', 'Segmentar red de invitados'],
      detect: 'El escaneo pasivo no se detecta; vigilar en cambio asociaciones anomalas.',
    },
  },
  {
    id: 'target',
    icon: 'Crosshair',
    title: 'Objetivo',
    what: 'Fijas el BSSID y el canal de TU red de laboratorio para centrar la captura.',
    command: 'airodump-ng -c 6 --bssid AA:BB:CC:DD:EE:FF -w captura wlan0mon',
    blueTeam: {
      risk: 'Centrarse en un AP concreto hace la captura mas eficiente.',
      defenses: ['Monitorizar APs legitimos', 'Detectar APs gemelos (evil twin) con el mismo SSID'],
      detect: 'WIDS/WIPS que alertan de BSSID duplicados o suplantacion.',
    },
  },
  {
    id: 'handshake',
    icon: 'Handshake',
    title: 'Handshake WPA',
    what: 'Captura el saludo de 4 pasos entre cliente y router (contiene la clave cifrada).',
    command: '# visible en airodump:  WPA handshake: AA:BB:CC:DD:EE:FF',
    blueTeam: {
      risk: 'Con el handshake se puede intentar crackear la clave OFFLINE sin limite de intentos.',
      defenses: ['Contrasena larga y aleatoria (20+ car.)', 'WPA3-SAE (resistente a crackeo offline)', 'EAP empresarial (RADIUS)'],
      detect: 'No se detecta la captura; la defensa es que la clave sea incrackeble.',
    },
  },
  {
    id: 'deauth',
    icon: 'Zap',
    title: 'Deauth (controlado)',
    what: 'Envia paquetes de desautenticacion para que un cliente se reconecte y suelte el handshake.',
    command: 'sudo aireplay-ng --deauth 5 -a <BSSID> -c <CLIENTE> wlan0mon',
    blueTeam: {
      risk: 'Es un ataque de denegacion de servicio: desconecta a usuarios reales. Afecta a terceros.',
      defenses: ['802.11w (PMF / Protected Management Frames)', 'WPA3 (exige PMF)', 'Apagar redes legacy sin PMF'],
      detect: 'WIDS detecta ráfagas de tramas deauth; alerta por volumen anomalo.',
    },
  },
  {
    id: 'crack',
    icon: 'KeyRound',
    title: 'Crackeo offline',
    what: 'Prueba contrasenas contra el handshake usando diccionario o fuerza bruta (GPU).',
    command: 'hashcat -m 22000 handshake.hc22000 rockyou.txt',
    blueTeam: {
      risk: 'Las claves cortas o comunes caen en minutos. rockyou tiene 14M de claves.',
      defenses: ['Frases de paso largas', 'No reutilizar claves', 'Rotacion periodica', 'WPA3-SAE'],
      detect: 'El crackeo es offline e invisible; la unica defensa es la robustez de la clave.',
    },
  },
];
