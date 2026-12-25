import type { SVGProps } from 'react';

const PATHS = {
  check: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19c3-5 6-8 10-10',
  cycle: 'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5',
  satellite: 'M9 9l6 6M4 8l4-4 4 4-4 4zM12 16l4-4 4 4-4 4zM5 15a5 5 0 0 0 4 4',
  book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  pin: 'M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 6.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  cloud: 'M7 17a4.5 4.5 0 0 1 0-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 18 17z',
  rain: 'M7 14a4.5 4.5 0 0 1 0-9 6 6 0 0 1 11.5 1.5A3.8 3.8 0 0 1 18 14zM8 17l-1 4M13 17l-1 4M18 17l-1 4',
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z',
  bag: 'M7 3h10l-2 4c3 2 4 5 4 8 0 4-2 6-7 6s-7-2-7-6c0-3 1-6 4-8zM9 14h6',
  spray: 'M8 9h7v12H8zM10 9V5h5M15 5h2M20 3v0M20 6v0M20 9v0',
  heat: 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM12 10v7',
  waves: 'M3 8c3-3 6 3 9 0s6 3 9 0M3 13c3-3 6 3 9 0s6 3 9 0M3 18c3-3 6 3 9 0s6 3 9 0',
  sprout: 'M12 21v-9M12 14c-5 0-8-3-8-7 5 0 8 2 8 7zM12 11c0-4 3-7 8-7 0 5-3 7-8 7z',
  fire: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 3-5 0 2 1 3 2 3 1-3 0-6 1-9z',
  down: 'M5 9l7 7 7-7',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  flask: 'M9 3h6M10 3v6L5 18a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 14h9',
  chart: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  send: 'M4 12l16-8-6 16-3-7zM11 13l9-9',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  alert: 'M12 3l10 18H2zM12 10v5M12 18v0',
  close: 'M6 6l12 12M18 6L6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, ...rest }: { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, 'name'>) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      <path d={PATHS[name]} />
    </svg>
  );
}

const VERDICT_PATHS = {
  stop: 'M22 6h20l16 16v20L42 58H22L6 42V22zM23 23l18 18M41 23L23 41',
  wait: 'M32 6a26 26 0 1 0 0 52 26 26 0 0 0 0-52M32 16v17l11 7',
  go: 'M32 6a26 26 0 1 0 0 52 26 26 0 0 0 0-52M20 33l9 9 16-19',
  unknown: 'M32 6a26 26 0 1 0 0 52 26 26 0 0 0 0-52M24 25a8 8 0 1 1 11 7c-2 1-3 2-3 5M32 46v0',
} as const;

export type VerdictIconName = keyof typeof VERDICT_PATHS;

export function VerdictIcon({ name }: { name: VerdictIconName }) {
  return (
    <svg aria-hidden="true" width={64} height={64} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={VERDICT_PATHS[name]} />
    </svg>
  );
}
