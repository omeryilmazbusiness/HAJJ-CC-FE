/** The sound of the welcome: the rock track of the film, the loop under the quick start and the cyber sounds of its keys and steps. */
import film from './film.m4a';
import loop from './loop.m4a';

export type Fx = 'type' | 'erase' | 'pick' | 'next' | 'back' | 'error' | 'start';

/** The loop inside loop.m4a, in seconds; the file has a little more on both sides, so that no gap is heard. */
const LOOP = { from: .25, length: 38.396 };
const BED = .5, FX = .7, KEEP = 'hajj360.welcome.muted';
const stored = () => { try { return localStorage.getItem(KEEP) === '1'; } catch { return false; } };

export class Sound {
  muted = stored();
  /** Lies outside the page, so that it can fade while the dashboard comes in. */
  readonly film = new Audio(film);
  private ctx = new AudioContext(); private out = this.ctx.createGain(); private bed = this.ctx.createGain(); private fx = this.ctx.createGain();
  private noise: AudioBuffer; private loop: Promise<AudioBuffer | null>; private playing: AudioBufferSourceNode | null = null; private wanted = false; private fading = 0; private last = 0;

  constructor() {
    const { ctx } = this;
    this.film.preload = 'auto'; this.film.muted = this.muted;
    this.out.gain.value = this.muted ? 0 : 1; this.bed.gain.value = 0; this.fx.gain.value = FX;
    this.bed.connect(this.out); this.fx.connect(this.out); this.out.connect(ctx.destination);
    // A short echo gives the keys their room.
    const wait = ctx.createDelay(.5), again = ctx.createGain(), wet = ctx.createGain(); wait.delayTime.value = .11; again.gain.value = .32; wet.gain.value = .26;
    this.fx.connect(wait); wait.connect(again); again.connect(wait); wait.connect(wet); wet.connect(this.out);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.loop = fetch(loop).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).catch(() => null);
    addEventListener('pointerdown', this.wake); addEventListener('keydown', this.wake);
  }
  /** Browsers may only allow sound after the first press. */
  private wake = () => { if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined); };

  mute(on: boolean) {
    this.muted = on; this.film.muted = on; this.glide(this.out, on ? 0 : 1, .08);
    try { localStorage.setItem(KEEP, on ? '1' : '0'); } catch { /* the choice then only lasts for this visit */ }
  }
  /** Starts the film track; false when the browser holds it back. */
  async play() { window.clearInterval(this.fading); this.bedTo(false); this.film.volume = 1; this.film.currentTime = 0; try { await this.film.play(); return true; } catch { return false; } }
  /** From the film to the loop of the quick start. */
  settle() { this.fadeFilm(900); this.bedTo(true); }
  /** Loop on or off, softly. */
  bedTo(on: boolean) {
    if (this.wanted === on) return; this.wanted = on;
    if (!on) { this.glide(this.bed, 0, .25); return; }
    this.glide(this.bed, BED, .5);
    void this.loop.then((b) => {
      if (!b || this.playing || this.ctx.state === 'closed') return; const s = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = LOOP.from; s.loopEnd = LOOP.from + LOOP.length; s.connect(this.bed); s.start(0, LOOP.from); this.playing = s;
    });
  }
  /** Fades everything out and lets it go. */
  leave() {
    removeEventListener('pointerdown', this.wake); removeEventListener('keydown', this.wake); this.wanted = false;
    this.fadeFilm(700); this.glide(this.out, 0, .2); window.setTimeout(() => { if (this.ctx.state !== 'closed') void this.ctx.close(); }, 1100);
  }
  private glide(g: GainNode, to: number, time: number) { const t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(to, t, time); }
  private fadeFilm(ms: number) {
    window.clearInterval(this.fading); const a = this.film, by = a.volume * 40 / ms;
    this.fading = window.setInterval(() => { a.volume = Math.max(0, a.volume - by); if (a.volume <= 0) { a.pause(); window.clearInterval(this.fading); } }, 40);
  }

  private tone(type: OscillatorType, from: number, to: number, at: number, len: number, gain: number) {
    const { ctx } = this, t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .7);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(g); g.connect(this.fx); o.start(t); o.stop(t + len);
  }
  /** Noise through a band that moves from one height to another. */
  private air(from: number, to: number, at: number, len: number, gain: number, q = 3) {
    const { ctx } = this, t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); const up = Math.min(.12, len * .3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + up); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(f); f.connect(g); g.connect(this.fx); s.start(t, Math.random() * .3); s.stop(t + len);
  }
  /** One sound of the interface. The tones lie in E minor, like the loop. */
  say(k: Fx) {
    if (this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime; if ((k === 'type' || k === 'erase') && now - this.last < .028) return; this.last = now;
    if (k === 'type') { const f = [1318.5, 1480, 1568, 1975.5, 2349.3][Math.floor(Math.random() * 5)]; this.air(5200, 3400, 0, .03, .5, 1.2); this.tone('square', f, f * .74, 0, .055, .1); }
    else if (k === 'erase') { this.air(2600, 1300, 0, .04, .5, 1.2); this.tone('square', 880, 494, 0, .07, .1); }
    else if (k === 'pick') { this.air(6400, 4200, 0, .03, .35, 1.2); this.tone('triangle', 987.8, 987.8, 0, .07, .3); this.tone('triangle', 1480, 1480, .055, .13, .28); }
    else if (k === 'next') { this.air(320, 6200, 0, .42, 1.1, 2.2); this.tone('sawtooth', 82.4, 329.6, 0, .3, .13); this.tone('sine', 110, 41.2, .24, .5, .9); [659.3, 987.8, 1318.5].forEach((f, i) => this.tone('triangle', f, f, .2 + i * .06, .34, .26)); }
    else if (k === 'back') { this.air(4200, 380, 0, .3, .9, 2.2); [987.8, 659.3].forEach((f, i) => this.tone('triangle', f, f, .06 + i * .07, .24, .24)); }
    else if (k === 'error') { [0, .13].forEach((a) => { this.tone('sawtooth', 116.5, 110, a, .11, .28); this.tone('square', 123.5, 116.5, a, .11, .16); }); }
    else { this.air(180, 7600, 0, .8, 1.3, 1.8); this.tone('sawtooth', 41.2, 164.8, 0, .7, .2); this.tone('sine', 130, 32.7, .62, 1.1, 1); [329.6, 493.9, 659.3, 987.8].forEach((f, i) => this.tone('triangle', f, f, .58 + i * .05, .9, .22)); }
  }
}
