import type { CSSProperties } from 'react';

const paths = {
  burger: <><path d="M4 10a8 8 0 0 1 16 0H4ZM4 18h16a2 2 0 0 1-2 3H6a2 2 0 0 1-2-3ZM3 14h18M5 14l3 2 4-2 4 2 3-2"/><path d="M9 6h.01M14 5h.01"/></>,
  bag: <><path d="M5 7h14l1 14H4L5 7Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></>,
  spark: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4M18 4h4"/></>,
  arrow: <><path d="M4 12h16m-6-6 6 6-6 6"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  minus: <path d="M5 12h14"/>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
  leaf: <><path d="M20 3C9 2 3 7 5 14c2 7 14 7 15-11ZM4 21 15 9"/></>,
  flame: <path d="M13 3c2 6-4 6-2 10 1 2 3 0 3-2 5 3 5 9-2 10C3 21 3 13 7 9c-1 4 1 5 2 3 2-3 1-6 4-9Z"/>,
  fries: <><path d="m5 10 2 11h10l2-11H5ZM7 10V4h3v6m1 0V2h3v8m1 0V5h3v5"/></>,
  drink: <><path d="m6 8 2 13h8l2-13H6ZM4 8h16M12 8l2-6h5"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  receipt: <><path d="M5 3h14v19l-3-2-4 2-4-2-3 2V3ZM8 7h8M8 11h8M8 15h5"/></>,
  refresh: <><path d="M20 8a8 8 0 1 0 1 7M20 3v5h-5"/></>,
  copy: <><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></>,
  send: <><path d="m3 3 19 9-19 9 4-9-4-9ZM7 12h15"/></>,
  trash: <><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/></>,
};

export type IconName = keyof typeof paths;
export function Icon({ name, size = 20, style, className = '' }: { name: IconName; size?: number; style?: CSSProperties; className?: string }) {
  return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
