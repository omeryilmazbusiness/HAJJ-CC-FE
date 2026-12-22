export type Sector = 'Arafat' | 'Mina';

export interface ShellProps {
  lang: 'en' | 'ar';
  onToggleLang: () => void;
  /** Receives a design file name (e.g. "06_Tasks_Board.dc.html") or a dashboard id. */
  onNavigate: (target: string) => void;
  /** Sector picked in the header; shared by every screen. */
  sector: Sector;
  onSector: (sector: Sector) => void;
  userName: string;
  userEmail?: string | null;
  signingOut: boolean;
  onSignOut: (allDevices: boolean) => void;
}
