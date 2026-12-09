"use client";

/**
 * Soft, synthesised UI sounds (Web Audio, no audio files, nothing to license).
 * One shared instance; the mute choice is remembered on the device.
 *
 * - pop: tapping a bubble (pitch by size: territories low, replies high)
 * - chime: replies blooming out, a rising pentatonic run
 * - whoosh: the camera flying somewhere
 * - roam: a quiet airy wind whose volume follows how fast you move the map
 * - knock / vote: a soft hollow tap when you take a side
 * - publish: a small confirmation
 */
const MUTE_KEY = "thoughts-muted";
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private listeners = new Set<(muted: boolean) => void>();
  muted = typeof window !== "undefined" && window.localStorage.getItem(MUTE_KEY) === "1";

  /** Browsers only allow audio after a user gesture; call from a pointer/keyboard handler. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      // A short airy echo makes everything feel like it's happening in a space.
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = 0.19;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.28;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.22;
      const tone = this.ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 2400;
      this.fx = this.ctx.createGain();
      this.fx.connect(this.master);
      this.fx.connect(delay);
      delay.connect(tone);
      tone.connect(feedback);
      feedback.connect(delay);
      tone.connect(wet);
      wet.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    window.localStorage.setItem(MUTE_KEY, m ? "1" : "0");
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
    this.listeners.forEach((fn) => fn(m));
  }

  subscribe(fn: (muted: boolean) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private ready() {
    return !!this.ctx && !this.muted && this.ctx.state === "running";
  }

  private makeNoise() {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private tone(freq: number, at: number, dur: number, peak: number, type: OscillatorType = "sine", glideTo?: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, at + dur * 0.8);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g);
    g.connect(this.fx);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  /** A rounded bubble pop. size: 0 = big territory, 1 = topic, 2 = thought, 3 = reply. */
  pop(size: 0 | 1 | 2 | 3 = 2) {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const base = [196, 294, 392, 523][size];
    this.tone(base * 1.5, t, 0.22, 0.32, "sine", base);
    this.tone(base * 3, t, 0.09, 0.06, "triangle", base * 2);
  }

  /** Replies blooming: one soft note per reply, rising. */
  chime(count: number, startDelayS = 0.12, stepS = 0.07) {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime + startDelayS;
    for (let i = 0; i < Math.min(count, 10); i++) {
      const f = PENTATONIC[i % PENTATONIC.length] * (i >= PENTATONIC.length ? 2 : 1);
      this.tone(f, t + i * stepS, 0.6, 0.07, "sine");
      this.tone(f * 2.01, t + i * stepS, 0.25, 0.015, "sine");
    }
  }

  /** The camera flying: a filtered breath of air. */
  whoosh(dur = 0.6) {
    if (!this.ready() || !this.noise) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(260, t);
    bp.frequency.exponentialRampToValueAtTime(1300, t + dur * 0.55);
    bp.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.fx);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Continuous roaming wind; call every frame with the camera speed in screen px/ms. */
  roam(speed: number) {
    if (!this.ctx || !this.noise) return;
    if (!this.windGain) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = "lowpass";
      this.windFilter.frequency.value = 400;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      src.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      src.start();
    }
    const v = Math.min(1, speed / 2.5);
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(this.muted ? 0 : v * 0.085, t, 0.08);
    this.windFilter!.frequency.setTargetAtTime(350 + v * 900, t, 0.1);
  }

  /**
   * A soft, hollow knock, like tapping a wooden bowl: a warm low note with a short woody
   * overtone and no echo. Agree / good idea knocks a little higher than disagree.
   */
  knock(up: boolean) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const f = up ? 392 : 311.13; // G4 / E♭4
    const out = ctx.createBiquadFilter();
    out.type = "lowpass";
    out.frequency.value = 2200;
    out.connect(this.master);
    const voice = (freq: number, peak: number, dur: number, drop: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq * (1 + drop), t);
      o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + dur + 0.05);
    };
    voice(f, 0.32, 0.42, 0.04); // the body of the bowl
    voice(f * 2.76, 0.07, 0.12, 0.02); // the woody overtone that makes it sound hollow
    voice(f / 2, 0.08, 0.3, 0); // a little warmth underneath
  }

  vote(agree: boolean) {
    this.knock(agree);
  }

  /** Publishing: a bright rising arpeggio. */
  publish() {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.08, 0.7, 0.1));
  }
}

export const sound = new Sound();
