import type { ReactNode } from 'react';
import { renewLogos, useLogo } from '../../api/logos';
import { Photo } from '../../components/Photo';
import { CTR, GROUPS } from './roster';

/** Placeholder marks of the sample companies. The real logo is added in the control panel and stands before them. */
const MARKS: Record<string, [string, ReactNode]> = {
  as: ['#7DD3FC', <><path d="M32 8L6 54h12l14-26 14 26h12z" /><path d="M35 34l-9 13h6l-3 10 10-14h-6z" opacity=".55" /></>],
  ab: ['#38BDF8', <><path d="M8 24c10-12 20-12 28-4s14 6 20-2v10c-8 8-16 8-24 1s-15-6-24 5z" /><path d="M8 42c10-12 20-12 28-4s14 6 20-2v10c-8 8-16 8-24 1s-15-6-24 5z" opacity=".55" /></>],
  mw: ['#22D3EE', <><path d="M32 5c11 15 18 24 18 34a18 18 0 01-36 0C14 29 21 20 32 5z" opacity=".5" /><path d="M14 38c6-5 12-5 18 0s12 5 18 0v1a18 18 0 01-36 0z" /></>],
  ns: ['#FBBF24', <><path d="M32 5l7 18 19 1-15 12 5 19-16-11-16 11 5-19L6 24l19-1z" /></>],
  lg: ['#FDE68A', <><circle cx="32" cy="32" r="11" /><path d="M29 5h6v11h-6zM29 48h6v11h-6zM5 29h11v6H5zM48 29h11v6H48zM11 15l4-4 8 8-4 4zM41 45l4-4 8 8-4 4zM49 11l4 4-8 8-4-4zM19 41l4 4-8 8-4-4z" opacity=".55" /></>],
  rf: ['#F0ABFC', <><path d="M32 5l27 27-27 27L5 32zM32 17L17 32l15 15 15-15z" fillRule="evenodd" /><path d="M32 24l8 8-8 8-8-8z" opacity=".55" /></>],
  he: ['#FCD34D', <><path d="M37 4L13 36h15l-4 24 27-34H35z" /></>],
  tl: ['#FDBA74', <><path d="M32 5l23 13-23 13L9 18z" /><path d="M9 24l20 11v24L9 47z" opacity=".55" /><path d="M55 24L35 35v24l20-12z" opacity=".8" /></>],
  bl: ['#CBD5E1', <><path d="M8 58V30l14-8v36z" opacity=".55" /><path d="M25 58V6l14 9v43z" /><path d="M42 58V27l14 8v23z" opacity=".55" /></>],
  se: ['#86EFAC', <><path d="M32 6a26 26 0 0126 26h-9a17 17 0 00-17-17z" /><path d="M32 58A26 26 0 016 32h9a17 17 0 0017 17z" /><path d="M35 19L22 35h8l-2 11 13-16h-8z" opacity=".6" /></>],
  zd: ['#FDBA74', <><path d="M8 40a24 24 0 0148 0z" /><path d="M29 8h6v6h-6zM4 45h56v7H4z" opacity=".55" /></>],
  wf: ['#A7F3D0', <><path d="M12 16h40l-6 42H18z" opacity=".55" /><path d="M8 6h48v8H8zM15 28h34l-2 14H17z" /></>],
};

/** Only the sample companies have a logo. */
export const hasLogo = (id: string) => id in MARKS;
export function CompanyLogo({ id }: { id: string }) {
  const [color, mark] = MARKS[id];
  return <svg className="clg" viewBox="0 0 64 64" fill={color} aria-hidden="true">{mark}</svg>;
}

const KEY = new Map(CTR.map((c) => [c.n[0], c.k]));
/** The logo of a firm by its name; without one a sample company keeps its mark, and any other gets its first letters. */
export function FirmLogo({ name }: { name: string }) {
  const src = useLogo(name), id = KEY.get(name), words = name.replace(/\bAl[- ]/g, '').split(/\s+/).filter(Boolean);
  return (
    <Photo src={src} onGone={renewLogos} className="clg">
      {id ? <CompanyLogo id={id} /> : <svg className="clg" viewBox="0 0 64 64" fill={GROUPS[0][2]} aria-hidden="true"><text x="32" y="43" textAnchor="middle" fontSize="30" fontWeight="600" fontFamily="inherit">{((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toUpperCase()}</text></svg>}
    </Photo>
  );
}
