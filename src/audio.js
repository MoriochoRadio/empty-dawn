/** 모든 소리를 코드로 만든다. 녹음 파일은 없다. */
export class Sound {
  constructor() { this.on = true; this.level = 0.75; this.tune = true; }
  /** 설정에서 고른 소리 크기(0~100)와 음악 켜기 */
  set(o) { this.level = 0.75 * (o.vol / 80); this.tune = !!o.music; if (this.ctx && this.on) this.out.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.05); }
  start() {
    if (this.ctx) return this.ctx.resume();
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.out.gain.linearRampToValueAtTime(this.on ? this.level : 0, c.currentTime + 4);
    const comp = (this.comp = c.createDynamicsCompressor());
    this.end = c.createGain(); this.end.gain.value = 2.1; this.out.connect(comp).connect(this.end).connect(c.destination);
    // 긴 울림
    const len = c.sampleRate * 4.5, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.rev = c.createConvolver();
    this.rev.buffer = ir;
    const rg = c.createGain(); rg.gain.value = 0.5;
    this.rev.connect(rg).connect(this.out);
    const nb = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noise = nb;
    const loop = (type, f, q, g) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const v = c.createGain(); v.gain.value = g; s.connect(fl).connect(v).connect(this.out); s.start(); return { fl, v }; };
    this.wind = loop("bandpass", 320, 0.7, 0.035);
    this.water = loop("lowpass", 520, 0.4, 0);
    this.hum = c.createGain(); this.hum.gain.value = 0;
    for (const [f, g] of [[60, 0.5], [120, 0.35], [240, 0.08]]) { const o = c.createOscillator(); o.frequency.value = f; const v = c.createGain(); v.gain.value = g * 0.12; o.connect(v).connect(this.hum); o.start(); }
    this.sea = this.swell(); this.bugs = this.crickets();
    this.hum.connect(this.out);
    this.next = c.currentTime + 1;
    this.step = 0;
    this.timer = setInterval(() => this.music(), 400);
  }
  /** 파도. 빠르기가 다른 두 물결이 밀려왔다 빠진다. */
  swell() {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0; out.connect(this.out);
    for (const [len, f0, f1, pan, at] of [[9, 260, 1500, -0.35, 0], [13, 220, 1100, 0.4, 5]]) {
      const n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let lo = 0, lo2 = 0;
      for (let i = 0; i < n; i++) { const p = i / n, up = p < 0.32 ? (p / 0.32) ** 2.2 : Math.pow(1 - (p - 0.32) / 0.68, 1.9), f = f0 + (f1 - f0) * up, k = 1 - Math.exp((-6.283 * f) / c.sampleRate), w = Math.random() * 2 - 1; lo += (w - lo) * k; lo2 += (lo - lo2) * k; d[i] = lo2 * (0.12 + 0.88 * up) * 2.4 + (w - lo) * up * up * 0.05; }
      const s = c.createBufferSource(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; p.pan.value = pan; s.connect(p).connect(out); s.start(0, at);
    }
    return out;
  }
  /** 귀뚜라미 몇 마리. 저마다 높이와 쉬는 때가 다르다. */
  crickets() {
    const c = this.ctx, len = 11, n = Math.floor(c.sampleRate * len), b = c.createBuffer(2, n, c.sampleRate), L = b.getChannelData(0), R = b.getChannelData(1);
    for (const [f, gap, beat, pan, g, off] of [[4350, 0.62, 3, 0.2, 1, 0], [4720, 0.86, 4, 0.8, 0.6, 0.3], [3980, 1.17, 3, 0.55, 0.45, 0.5]]) for (let t = off; t < len - 0.3; t += gap * (0.9 + Math.random() * 0.25)) { if (Math.random() < 0.16) t += gap * 2; for (let k = 0; k < beat; k++) { const i0 = Math.floor((t + k * 0.034) * c.sampleRate), m = Math.floor(0.022 * c.sampleRate); for (let i = 0; i < m && i0 + i < n; i++) { const v = Math.sin((6.283 * f * i) / c.sampleRate) * Math.sin((Math.PI * i) / m) ** 1.5 * g * (0.55 + 0.2 * k); L[i0 + i] += v * (1 - pan); R[i0 + i] += v * pan; } } }
    const s = c.createBufferSource(), v = c.createGain(); s.buffer = b; s.loop = true; v.gain.value = 0; s.connect(v).connect(this.out); const w = c.createGain(); w.gain.value = 0.25; v.connect(w).connect(this.rev); s.start(); return v;
  }
  /** 참새 한 마리가 두어 번 짹짹 */
  bird() {
    const c = this.ctx, t0 = c.currentTime + 0.05, p = c.createStereoPanner(), far = 0.35 + Math.random() * 0.65, f = 3500 + Math.random() * 1100; p.pan.value = Math.random() * 1.6 - 0.8; p.connect(this.out); const w = c.createGain(); w.gain.value = 0.5; p.connect(w).connect(this.rev);
    for (let i = 0, t = t0, n = 2 + Math.floor(Math.random() * 4); i < n; i++, t += 0.12 + Math.random() * 0.13) { const o = c.createOscillator(), v = c.createGain(), d = 0.05 + Math.random() * 0.04; o.frequency.setValueAtTime(f * (1.05 + Math.random() * 0.2), t); o.frequency.exponentialRampToValueAtTime(f * 1.5, t + d * 0.35); o.frequency.exponentialRampToValueAtTime(f * 0.86, t + d); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.03 * far, t + d * 0.3); v.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(v).connect(p); o.start(t); o.stop(t + d + 0.02); }
  }
  tone(f, t, dur, g, type = "sine", wet = 1, dry = 0.3) {
    const c = this.ctx, o = c.createOscillator(), v = c.createGain();
    o.type = type; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 9;
    v.gain.setValueAtTime(0.0001, t);
    v.gain.linearRampToValueAtTime(g, t + dur * 0.35);
    v.gain.linearRampToValueAtTime(0.0001, t + dur);
    const w = c.createGain(), d = c.createGain(); w.gain.value = wet; d.gain.value = dry;
    o.connect(v); v.connect(w).connect(this.rev); v.connect(d).connect(this.out);
    o.start(t); o.stop(t + dur + 0.1);
  }
  /** 느리게 바뀌는 화음 위에 드문드문 떨어지는 음 */
  music() {
    const c = this.ctx;
    if (!this.on || !this.tune || c.state !== "running" || c.currentTime + 1.5 < this.next) return;
    const CH = [[146.8, 220, 277.2, 329.6], [123.5, 185, 246.9, 293.7], [98, 196, 246.9, 370], [110, 164.8, 277.2, 329.6], [146.8, 220, 277.2, 415.3], [92.5, 185, 220, 329.6]];
    const ch = CH[this.step % CH.length], t = Math.max(this.next, c.currentTime + 0.05);
    ch.forEach((f, i) => this.tone(f, t + i * 0.5, 11, 0.042, i ? "sine" : "triangle"));
    for (let i = 0; i < 3; i++) if (Math.random() < 0.7) this.pluck(ch[1 + Math.floor(Math.random() * 3)] * (Math.random() < 0.6 ? 2 : 4), t + 1 + Math.random() * 7, 0.042);
    this.next = t + 9;
    this.step++;
  }
  pluck(f, t, g) {
    if (!this.ctx) return;
    const c = this.ctx, o = c.createOscillator(), v = c.createGain();
    o.frequency.value = f;
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    o.connect(v); v.connect(this.rev); const d = c.createGain(); d.gain.value = 0.35; v.connect(d).connect(this.out);
    o.start(t); o.stop(t + 2.7);
  }
  burst(f, dur, g, type = "bandpass", q = 1) {
    if (!this.ctx) return;
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), v = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl).connect(v); v.connect(this.out); const w = c.createGain(); w.gain.value = 0.35; v.connect(w).connect(this.rev);
    s.start(t, Math.random() * 2, dur + 0.05);
  }
  foot(wet) { if (wet === "snow") { this.burst(1500 + Math.random() * 500, 0.13, 0.08, "bandpass", 0.7); this.burst(420, 0.1, 0.09, "lowpass"); return; } wet ? this.burst(900, 0.28, 0.09, "bandpass", 0.8) : this.burst(240 + Math.random() * 120, 0.09, 0.14, "lowpass", 0.7); }
  /** 앞서 걷는 발자국. 멀수록 작다 */
  step2(d) { const g = Math.max(0, 1 - d / 22) * 0.07; if (g < 0.004) return; this.burst(1250 + Math.random() * 300, 0.12, g, "bandpass", 0.8); this.burst(380, 0.1, g, "lowpass"); }
  alert() { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 2; i++) { this.pluck(784, t + i * 0.7, 0.1); this.pluck(1046, t + 0.16 + i * 0.7, 0.09); } }
  shutter() { this.burst(3200, 0.05, 0.22, "highpass"); setTimeout(() => this.burst(2200, 0.08, 0.16, "highpass"), 70); }
  door() { this.burst(180, 0.35, 0.3, "lowpass"); if (this.ctx) { const t = this.ctx.currentTime + 0.12; this.pluck(988, t, 0.05); this.pluck(740, t + 0.2, 0.05); } }
  pick() { if (this.ctx) this.pluck(1318, this.ctx.currentTime, 0.05); }
  ring() { if (!this.ctx) return; const t = this.ctx.currentTime; for (let i = 0; i < 10; i++) this.pluck(i % 2 ? 1480 : 1245, t + i * 0.07, 0.028); }
  whale() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(170, t); o.frequency.linearRampToValueAtTime(92, t + 2.4); o.frequency.linearRampToValueAtTime(128, t + 5); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.075, t + 1.2); v.gain.linearRampToValueAtTime(0.0001, t + 5.4); o.connect(v).connect(this.rev); o.start(t); o.stop(t + 5.6); }
  /** 멀리서 뒤늦게 닿는 불꽃놀이 소리 */
  boom() { this.burst(70 + Math.random() * 50, 1.5, 0.3, "lowpass", 0.9); if (Math.random() < 0.6) setTimeout(() => this.burst(2600, 0.9, 0.02, "bandpass", 0.5), 420); }
  mix({ wind = 0.035, water = 0, hum = 0, sea = 0, night = 0, morn = 0 }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wind.v.gain.setTargetAtTime(wind, t, 0.8); this.wind.fl.frequency.setTargetAtTime(280 + 120 * Math.sin(t * 0.23), t, 1);
    this.water.v.gain.setTargetAtTime(water, t, 0.8); this.hum.gain.setTargetAtTime(hum, t, 0.5);
    this.sea.gain.setTargetAtTime(sea * 0.3, t, 1.2); this.bugs.gain.setTargetAtTime(night * 0.02, t, 1.5);
    if (morn && Math.random() < 0.055) this.bird();
  }
  mute(v) { this.on = !v; if (this.ctx) this.out.gain.setTargetAtTime(v ? 0 : this.level, this.ctx.currentTime, 0.1); }
}
