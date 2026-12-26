/** What a GPM sees after signing in: the film, then the quick start. Next leaves both for the dashboard. */
import { useEffect, useRef, useState } from 'react';
import type { SiteMap } from '../screens/site/field';
import { RadarLoader } from '../components/RadarLoader';
import { GpmIcon } from '../shell/icons';
import { words } from '../screens/site/data';
import { still as calm } from '../screens/site/ui';
import { CUT, HERO, play } from './film';
import { FilmText, type Teller } from './FilmText';
import { QuickStart, EMPTY, type Draft } from './QuickStart';
import { Scenes, type Layer } from './scenes';
import type { Sound } from './sound';
import './welcome.css';

export interface WelcomeProps { lang: 'en' | 'ar'; emblem: string; /** Music and interface sounds. */ sound?: Sound; /** Begin with this step instead of the film. */ from?: number; draft?: Partial<Draft>; onLang: () => void; onDone: (draft: Draft) => void; onLater: () => void; onScenes?: (s: Scenes) => void; onMap?: (m: SiteMap) => void }
const LAYERS: Layer[] = ['orbit', 'map', 'tent'];

export function Welcome({ lang, emblem, sound, from, draft: first, onLang, onDone, onLater, onScenes }: WelcomeProps) {
  const w = words(lang), { T, ar } = w, still = calm();
  const canvases = useRef<Partial<Record<Layer, HTMLCanvasElement | null>>>({}), teller = useRef<Teller | null>(null), clock = useRef(from === undefined && !still ? 0 : CUT.end);
  const [scenes, setScenes] = useState<Scenes | null>(null), [failed, setFailed] = useState(false), [phase, setPhase] = useState<'film' | 'setup'>(from === undefined ? 'film' : 'setup'), [ended, setEnded] = useState(false), [mute, setMute] = useState(!!sound?.muted);
  const [step, setStep] = useState(from ?? 0), [draft, setDraft] = useState<Draft>({ ...EMPTY, ...first });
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
    if (!scenes) return; let raf = 0, last = 0;
    if (at.current === 'film' && clock.current === 0) void sound?.play();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(.1, (now - (last || now)) / 1000); last = now; if (document.hidden) return;
      if (at.current === 'film') {
        // A slow machine draws fewer frames, it must not fall behind the sound: at the very start the sound waits, later the film catches up.
        const a = sound?.film, ahead = a && !a.paused ? a.currentTime - clock.current - dt : 0;
        if (a && ahead > .25) { if (clock.current < 1) a.currentTime = clock.current; else clock.current = a.currentTime; }
        const t = (clock.current += dt), r = play(scenes, t, dt); teller.current?.tell(t, r.hud, r.flash, scenes.orbit); if (t > CUT.title + 3.6) setEnded(true); } else scenes.step(dt);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [scenes, sound]);

  // The loop takes over where the film track ends, or as soon as the quick start opens.
  useEffect(() => { if (!sound) return; if (phase === 'setup') sound.settle(); else if (ended) sound.bedTo(true); }, [sound, phase, ended]);
  const begin = () => { sound?.say('start'); setPhase('setup'); setEnded(true); };
  const replay = () => { clock.current = 0; setEnded(false); setPhase('film'); void sound?.play(); };
  const quiet = () => { const on = !mute; setMute(on); sound?.mute(on); };
  const leave = () => { sound?.say('next'); onLater(); };
  const speaker = sound && <button type="button" onClick={quiet}>{mute ? T('Sound on', 'تشغيل الصوت') : T('Sound off', 'كتم الصوت')}</button>;
  const next = <button type="button" className="wc-next" onClick={leave}>{T('Next: dashboard', 'التالي: لوحة المعلومات')}<GpmIcon name="chevron" size={22} /></button>;
  return (
    <main className={`wc${phase === 'setup' ? ' gone' : ''}`} dir={ar ? 'rtl' : 'ltr'} lang={lang}>
      {LAYERS.map((l) => <canvas key={l} ref={(el) => { canvases.current[l] = el; }} aria-hidden="true" style={{ visibility: l === 'orbit' ? 'visible' : 'hidden' }} />)}
      {phase === 'film' && <>
        <FilmText w={w} teller={teller} />
        {!scenes && !failed && <div className="wf-load"><RadarLoader /></div>}
        {ended && <div className="wf-go"><button type="button" className="wc-cta" autoFocus onClick={begin}>{T('Set up your command center', 'جهّز مركز قيادتك')}<GpmIcon name="chevron" size={24} /></button><p>{T('Six short steps. Three of them can wait.', 'ست خطوات قصيرة، ثلاث منها يمكن تأجيلها.')}</p>{next}</div>}
        {!ended && <div className="wf-ctl">{speaker}<button type="button" disabled={!scenes} onClick={begin}>{T('Quick start', 'البداية السريعة')}</button>{next}</div>}
      </>}
      {phase === 'setup' && scenes && <QuickStart w={w} scenes={scenes} still={still} draft={draft} setDraft={setDraft} step={step} setStep={setStep} onDone={() => { sound?.say('start'); onDone(draft); }} next={next} speaker={speaker} say={(k) => sound?.say(k)} onLang={onLang} onReplay={replay} />}
      {failed && phase === 'film' && <div className="wf-go" style={{ top: 460 }}><button type="button" className="wc-cta" onClick={onLater}>{T('Open the command center', 'افتح مركز القيادة')}<GpmIcon name="chevron" size={24} /></button></div>}
    </main>
  );
}
