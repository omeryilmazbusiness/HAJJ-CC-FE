/** Full-screen camera with a frame: a few photos and one short video. Where the page may not use the camera, the phone's own camera app takes over. */
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { GpmIcon } from '../shell/icons';
import { MAX_PHOTOS, VIDEO_BYTES, VIDEO_SECONDS, VIDEO_TYPES, type Media } from './data';
import type { Text } from './ready';
import { useWords } from './words';

/** Longest side of a photo in pixels. */
const SIDE = 1600;
const TYPES = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
let next = 0;
const make = (kind: Media['kind'], blob: Blob): Media => ({ id: ++next, kind, blob, url: URL.createObjectURL(blob) });

/** A JPEG of the given part of the picture. Drawing it anew also drops the place and other data that a phone writes into its photos. */
function toJpeg(source: CanvasImageSource, x: number, y: number, w: number, h: number): Promise<Blob | null> {
  const scale = Math.min(1, SIDE / Math.max(w, h)), canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  canvas.getContext('2d')!.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
}

/** Length of a video in seconds; not a number when the browser cannot read it. */
function lengthOf(file: Blob): Promise<number> {
  return new Promise((done) => {
    const video = document.createElement('video'), url = URL.createObjectURL(file);
    const end = (seconds: number) => { URL.revokeObjectURL(url); done(seconds); };
    video.preload = 'metadata';
    video.onloadedmetadata = () => end(video.duration);
    video.onerror = () => end(NaN);
    video.src = url;
  });
}

export function Camera({ title, media, onAdd, onReview, onSend, onClose }: { title: Text; media: readonly Media[]; onAdd: (m: Media) => void; /** Look over the pictures or add a few words. */ onReview: () => void; onSend: () => void; onClose: () => void }) {
  const { T, X, N } = useWords();
  const [mode, setMode] = useState<Media['kind']>('photo'), [state, setState] = useState<'starting' | 'live' | 'off'>('starting');
  const [recording, setRecording] = useState(false), [seconds, setSeconds] = useState(0), [error, setError] = useState('');
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), recorder = useRef<MediaRecorder | null>(null), busy = useRef(false);

  useEffect(() => {
    let gone = false;
    const off = () => { if (!gone) setState('off'); };
    const start = async () => {
      // Missing on pages without https and in some in-app browsers.
      if (!navigator.mediaDevices?.getUserMedia) return off();
      try {
        // No sound: people nearby are not recorded, and the phone asks for the camera only.
        const live = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (gone) return live.getTracks().forEach((t) => t.stop());
        stream.current = live;
        live.getVideoTracks()[0].onended = off;
        video.current!.srcObject = live;
        setState('live');
      } catch { off(); }
    };
    void start();
    return () => {
      gone = true;
      if (recorder.current) { recorder.current.onstop = null; if (recorder.current.state !== 'inactive') recorder.current.stop(); recorder.current = null; }
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const from = performance.now();
    const tick = window.setInterval(() => setSeconds(Math.min(VIDEO_SECONDS, Math.floor((performance.now() - from) / 1000))), 200);
    const stop = window.setTimeout(() => recorder.current?.state === 'recording' && recorder.current.stop(), VIDEO_SECONDS * 1000);
    return () => { window.clearInterval(tick); window.clearTimeout(stop); };
  }, [recording]);

  const photos = media.filter((m) => m.kind === 'photo').length;
  const full = mode === 'photo' ? photos >= MAX_PHOTOS : media.some((m) => m.kind === 'video');
  const canRecord = typeof MediaRecorder !== 'undefined';

  const shoot = async () => {
    const v = video.current!;
    if (busy.current) return;
    busy.current = true;
    // Pressed before the first picture has arrived.
    if (!v.videoWidth) await new Promise((done) => v.addEventListener('loadeddata', done, { once: true }));
    // Only what the frame shows: the picture is cut to the shape of the view.
    const shape = v.clientWidth / v.clientHeight, w = Math.min(v.videoWidth, v.videoHeight * shape), h = w / shape;
    const blob = await toJpeg(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h);
    busy.current = false;
    if (blob && stream.current) onAdd(make('photo', blob));
  };
  const record = () => {
    if (recorder.current?.state === 'recording') return recorder.current.stop();
    const parts: Blob[] = [], mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream.current!, { mimeType, videoBitsPerSecond: 2_500_000 });
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = () => { recorder.current = null; setRecording(false); if (parts.length) onAdd(make('video', new Blob(parts, { type: r.mimeType }))); };
    recorder.current = r;
    r.start();
    setSeconds(0); setRecording(true);
  };
  const fromPhone = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || busy.current) return;
    busy.current = true; setError('');
    if (mode === 'video') {
      // A phone stops a little after the tenth second.
      const long = await lengthOf(file);
      if (file.size > VIDEO_BYTES || !VIDEO_TYPES.includes(file.type)) setError(T('This video cannot be sent. Take a photo.', 'لا يمكن إرسال هذا الفيديو. التقط صورة.'));
      else if (long < VIDEO_SECONDS + 1) onAdd(make('video', file));
      else setError(Number.isNaN(long) ? T('This video cannot be read. Try again.', 'تعذرت قراءة الفيديو. حاول مرة أخرى.') : T('The video is longer than 10 seconds.', `الفيديو أطول من ${N(10)} ثوانٍ.`));
    } else {
      const image = await createImageBitmap(file).catch(() => null), blob = image && await toJpeg(image, 0, 0, image.width, image.height);
      if (blob) onAdd(make('photo', blob)); else setError(T('This photo cannot be read. Try again.', 'تعذرت قراءة الصورة. حاول مرة أخرى.'));
    }
    busy.current = false;
  };

  const last = media.at(-1);
  const hint = error || (full ? (mode === 'photo' ? T(`${MAX_PHOTOS} photos taken`, `تم التقاط ${N(MAX_PHOTOS)} صور`) : T('Video recorded', 'تم تسجيل الفيديو'))
    : recording ? `${N(`0:${String(seconds).padStart(2, '0')}`)} / ${N(`0:${VIDEO_SECONDS}`)}`
    : state === 'live' && mode === 'video' ? T('Up to 10 seconds', `حتى ${N(10)} ثوانٍ`) : '');
  const label = mode === 'photo' ? T('Take photo', 'التقاط صورة') : recording ? T('Stop', 'إيقاف') : T('Record video', 'تسجيل فيديو');
  return (
    <main className="sq-cam">
      <div className="sq-bar"><button type="button" className="sq-round" aria-label={T('Close', 'إغلاق')} onClick={onClose}><GpmIcon name="close" size={24} /></button><h1>{X(title)}</h1></div>
      <div className="sq-view" data-recording={recording || undefined}>
        <video ref={video} autoPlay muted playsInline hidden={state !== 'live'} />
        {state === 'off' && <p>{T('The page cannot use the camera. The button below opens the camera of your phone.', 'لا يمكن للصفحة استخدام الكاميرا. الزر أدناه يفتح كاميرا هاتفك.')}</p>}
        <i /><i /><i /><i />
      </div>
      <p className="sq-hint" role="status" data-error={!!error || undefined}>{hint}</p>
      <div className="sq-mode">
        {(['photo', 'video'] as const).map((m) => <button key={m} type="button" aria-pressed={mode === m} disabled={recording || (m === 'video' && state === 'live' && !canRecord)} onClick={() => { setMode(m); setError(''); }}><GpmIcon name={m === 'photo' ? 'camera' : 'film'} size={26} />{m === 'photo' ? T('Photo', 'صورة') : T('Video', 'فيديو')}</button>)}
      </div>
      <div className="sq-ctl">
        {last ? <button type="button" className="sq-last" disabled={recording} aria-label={T('Look over and describe', 'مراجعة ووصف')} onClick={onReview}>{last.kind === 'photo' ? <img src={last.url} alt="" /> : <video src={last.url} muted playsInline />}<b>{N(media.length)}</b><i><GpmIcon name="pen" size={18} /></i></button> : <span />}
        {state === 'off'
          ? <label className="sq-shot" data-mode={mode} data-off={full || undefined}><input type="file" accept={mode === 'photo' ? 'image/*' : 'video/*'} capture="environment" disabled={full} aria-label={label} onChange={(e) => void fromPhone(e)} /><i /></label>
          : <button type="button" className="sq-shot" data-mode={mode} data-recording={recording || undefined} aria-label={label} disabled={state !== 'live' || full} onClick={() => (mode === 'photo' ? void shoot() : record())}><svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="39" pathLength="1" /></svg><i /></button>}
        <button type="button" className="sq-next" disabled={!media.length || recording} aria-label={T('Send', 'إرسال')} onClick={onSend}><GpmIcon name="send" size={34} className="sq-turn" /></button>
      </div>
    </main>
  );
}
