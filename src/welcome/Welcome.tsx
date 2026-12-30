/** What a GPM sees after signing in: the film, then the quick start. Next leaves both for the dashboard. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SiteMap } from '../screens/site/field';
import { RadarLoader } from '../components/RadarLoader';
import { GpmIcon } from '../shell/icons';
import { words } from '../screens/site/data';
import { still as calm } from '../screens/site/ui';
import { CUT, HERO, play } from './film';
import { FilmText, type Teller } from './FilmText';
import { useCompany } from '../shell/settings/company';
import type { Ai } from './AiSetup';
import { NO_AI, type Draft } from './draft';
import { QuickStart } from './QuickStart';
import { Scenes, type Layer } from './scenes';
import type { Sound } from './sound';
import './welcome.css';

export interface WelcomeProps { /** The company of the account. */ company?: { slug: string; name: string }; lang: 'en' | 'ar'; emblem: string; /** Music and interface sounds. */ sound?: Sound; /** Begin with this step instead of the film. */ from?: number; /** The AI that was chosen before. */ ai?: Ai; onLang: () => void; /** Saves the answers; fails with the reason. */ onDone: (draft: Draft) => Promise<void>; onLater: () => void; onScenes?: (s: Scenes) => void; onMap?: (m: SiteMap) => void }
const LAYERS: Layer[] = ['orbit', 'map', 'tent'];

export function Welcome({ company, lang, emblem, sound, from, ai, onLang, onDone, onLater, onScenes }: WelcomeProps) {
  const w = useMemo(() => words(lang), [lang]), { T, ar } = w, still = calm();
  const canvases = useRef<Partial<Record<Layer, HTMLCanvasElement | null>>>({}), teller = useRef<Teller | null>(null), clock = useRef(from === undefined && !still ? 0 : CUT.end);
  const [scenes, setScenes] = useState<Scenes | null>(null), [failed, setFailed] = useState(false), [phase, setPhase] = useState<'film' | 'setup'>(from === undefined ? 'film' : 'setup'), [ended, setEnded] = useState(false), [mute, setMute] = useState(!!sound?.muted);
  const [step, setStep] = useState(from ?? 0);
  // What was typed here lies over what the company has saved, which may still be on its way.
  const { state, company: known, saved, planned } = useCompany(), [mine, setMine] = useState<Partial<Draft>>({});
  const ours = company?.slug.toLowerCase() === 'emaar' && !saved ? { ar: known.ar || 'إعمار', logo: emblem } : {};
  const draft: Draft = { ...known, en: known.en || (company?.name ?? ''), ...ours, people: [], ai: ai ?? NO_AI, ...mine };
  const at = useRef(phase); useEffect(() => { at.current = phase; }, [phase]);

  // The pictures are built while the screen is still black: the film is also the loading time.
  useEffect(() => {
    let s: Scenes | null = null, off = false, n = 0; const img = new Image();
    img.onload = async () => {
      if (off) return;
      try { await Promise.race([document.fonts.load('600 40px Inter'), new Promise((r) => setTimeout(r, 1200))]); if (off) return; s = new Scenes({ ...canvases.current } as Record<Layer, HTMLCanvasElement>, img, still); } catch { setFailed(true); return; }
      const more = () => { if (off || !s) return; s.load(n++, HERO); if (n < 3) requestAnimationFrame(more); else { setScenes(s); onScenes?.(s); } }; requestAnimationFrame(more);
    };
    img.onerror = () => setFailed(true); img.src = emblem;
    return () => { off = true; s?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!scenes) return; let raf = 0, last = 0, asked = 0, wait = false;
    // The first picture comes with the first beat, but never waits long for it.
    if (at.current === 'film' && clock.current === 0 && sound) { wait = true; const go = () => { wait = false; }; void sound.play().then(go); window.setTimeout(go, 2000); }
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; if (document.hidden || (wait && at.current === 'film')) return;
      if (at.current === 'film') {
        // A slow machine draws fewer frames, it must not fall behind the sound: at the very start the sound waits, later the film catches up.
        const a = sound?.film, ahead = a && !a.paused ? a.currentTime - clock.current - dt : 0;
        if (a && ahead > .25) { if (clock.current < 1) a.currentTime = clock.current; else clock.current = a.currentTime; }
        // A track that came late, over a slow line, catches up with the picture.
        else if (a && ahead < -.4 && a.readyState > 2 && clock.current < CUT.title && now - asked > 2500) { asked = now; a.currentTime = clock.current; }
        const t = (clock.current += dt), r = play(scenes, t, dt); teller.current?.tell(t, r.hud, r.flash, scenes.orbit); if (t > CUT.title + 3.6) setEnded(true); } else scenes.step(dt);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [scenes, sound]);

  // The loop takes over where the film track ends, or as soon as the quick start opens.
  useEffect(() => { if (!sound) return; if (phase === 'setup') sound.settle(); else if (ended) sound.bedTo(true); }, [sound, phase, ended]);
  const begin = () => { sound?.say('start'); setPhase('setup'); setEnded(true); };
  const home = () => { sound?.say('back'); scenes?.plain(); clock.current = CUT.end; setEnded(true); setPhase('film'); };
  const replay = () => { scenes?.plain(); clock.current = 0; setEnded(false); setPhase('film'); void sound?.play(); };
  const quiet = () => { const on = !mute; setMute(on); sound?.mute(on); };
  const leave = () => { sound?.say('next'); onLater(); };
  const speaker = sound && <button type="button" className="wc-icon" onClick={quiet} aria-label={mute ? T('Sound on', 'تشغيل الصوت') : T('Sound off', 'كتم الصوت')} title={mute ? T('Sound on', 'تشغيل الصوت') : T('Sound off', 'كتم الصوت')}><GpmIcon name={mute ? 'sound' : 'mute'} size={26} /></button>;
  const langs = <span className="wc-lang" role="group" aria-label={T('Language', 'اللغة')}>{(['en', 'ar'] as const).map((l) => <button type="button" key={l} lang={l} aria-label={l === 'en' ? 'English' : 'العربية'} aria-pressed={lang === l} onClick={() => { if (l !== lang) { sound?.say('pick'); onLang(); } }}>{l.toUpperCase()}</button>)}</span>;
  const next = <button type="button" className="wc-next" onClick={leave}><GpmIcon name="dashboard" size={19} />{T('Next: dashboard', 'التالي: لوحة المعلومات')}</button>;
  return (
    <main className={`wc${phase === 'setup' ? ' gone' : ''}`} dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      {LAYERS.map((l) => <canvas key={l} ref={(el) => { canvases.current[l] = el; }} aria-hidden="true" style={{ visibility: l === 'orbit' ? 'visible' : 'hidden' }} />)}
      {phase === 'film' && <>
        <FilmText w={w} teller={teller} />
        {!scenes && !failed && <div className="wf-load"><RadarLoader /></div>}
        {ended && <div className="wf-go">{langs}<div className="wf-ways"><button type="button" className="wc-cta" autoFocus onClick={begin}>{T('Set up your command center', 'جهّز مركز قيادتك')}<GpmIcon name="chevron" size={24} /></button><i>{T('or', 'أو')}</i>{next}</div><p>{T('Seven short steps. Most of it is already filled in.', 'سبع خطوات قصيرة، ومعظمها مكتوب مسبقًا.')}</p></div>}
        <div className="wf-ctl">{speaker}{!ended && <><button type="button" disabled={!scenes} onClick={begin}>{T('Quick start', 'البداية السريعة')}</button>{next}</>}</div>
      </>}
      {phase === 'setup' && scenes && <QuickStart w={w} emblem={emblem} scenes={scenes} still={still} known={state} planned={planned} draft={draft} set={(p) => setMine((q) => ({ ...q, ...p }))} onAdd={(p) => setMine((q) => ({ ...q, people: [...(q.people ?? []), p] }))} step={step} setStep={setStep} onDone={async () => { await onDone(draft); sound?.say('start'); }} onHome={home} next={next} speaker={speaker} langs={langs} say={(k) => sound?.say(k)} onReplay={replay} />}
      {failed && phase === 'film' && <div className="wf-go" style={{ top: 460 }}><button type="button" className="wc-cta" onClick={onLater}>{T('Open the command center', 'افتح مركز القيادة')}<GpmIcon name="chevron" size={24} /></button></div>}
    </main>
  );
}
