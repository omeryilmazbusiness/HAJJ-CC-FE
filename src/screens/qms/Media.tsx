import { useRef, useState, type MouseEvent } from 'react';
import type { Shot, Text } from './issues';
import { ICON, Icon, useL } from './ui';

/** Field photos, one at a time. A click zooms in where the pointer is, moving the pointer looks around, a second click zooms out. */
export function Photo({ shots, label, note }: { shots: readonly Shot[]; label: Text; note?: Text }) {
  const { T, N } = useL();
  const [origin, setOrigin] = useState<string | null>(null), [n, setN] = useState(0), src = (shots[n] ?? shots[0]).url;
  const at = (e: MouseEvent) => {
    // Opening from the keyboard has no pointer position: zoom into the middle.
    if (!e.clientX && !e.clientY) return '50% 50%';
    const r = e.currentTarget.getBoundingClientRect();
    return `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  };
  return (
    <figure className="qph">
      <button
        type="button" className={origin ? 'in' : ''} aria-pressed={!!origin} aria-label={`${T(label)} · ${T(['Zoom', 'تكبير'])}`}
        onClick={(e) => setOrigin(origin ? null : at(e))}
        onMouseMove={(e) => { if (origin) setOrigin(at(e)); }}
        onMouseLeave={() => setOrigin(null)}
      >
        <img src={src} alt={note ? T(note) : T(label)} style={origin ? { transformOrigin: origin } : undefined} />
      </button>
      <figcaption>
        <b>{T(label)}</b>{note && <p>{T(note)}</p>}
        {shots.length > 1 && <nav aria-label={T(['Photos', 'الصور'])}>{shots.map((x, i) => <button key={x.id} type="button" aria-pressed={i === n} aria-label={`${T(['Photo', 'صورة'])} ${N(i + 1)}`} onClick={() => setN(i)}>{N(i + 1)}</button>)}</nav>}
      </figcaption>
    </figure>
  );
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Video({ src, poster, note }: { src: string; poster?: string; note?: Text }) {
  const { T, N } = useL();
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [failed, setFailed] = useState(false);
  const toggle = () => {
    const v = el.current!;
    if (v.paused) v.play().catch(() => undefined);
    else v.pause();
  };
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else box.current!.requestFullscreen?.().catch(() => undefined);
  };
  const playLabel = playing ? T(['Pause', 'إيقاف مؤقت']) : T(['Play', 'تشغيل']);
  return (
    <figure className="qvd">
      <div ref={box} className={playing ? 'on' : ''}>
        <video
          ref={el} src={src} poster={poster} playsInline preload="metadata" onClick={toggle}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => setFailed(true)}
          onLoadedMetadata={(e) => setLength(e.currentTarget.duration)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        />
        {failed
          ? <p role="alert">{T(['This video cannot be played', 'تعذر تشغيل هذا الفيديو'])}</p>
          : !playing && <button type="button" className="qbp" tabIndex={-1} aria-hidden="true" onClick={toggle}><Icon d={ICON.play} size={34} fill /></button>}
        {!failed && (
          <div className="qvc" dir="ltr">
            <button type="button" aria-label={playLabel} onClick={toggle}><Icon d={playing ? ICON.pause : ICON.play} size={20} fill={!playing} /></button>
            <input
              type="range" min={0} max={length || 1} step={0.05} value={time} aria-label={T(['Position', 'الموضع'])}
              style={{ backgroundSize: `${(time / (length || 1)) * 100}% 2px` }}
              onChange={(e) => { el.current!.currentTime = Number(e.target.value); setTime(Number(e.target.value)); }}
            />
            <time>{N(mmss(time))} / {N(mmss(length))}</time>
            <button type="button" aria-label={T(['Full screen', 'ملء الشاشة'])} onClick={fullscreen}><Icon d={ICON.expand} /></button>
          </div>
        )}
      </div>
      {note && <figcaption><p>{T(note)}</p></figcaption>}
    </figure>
  );
}
