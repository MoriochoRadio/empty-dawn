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
  foot(wet) { if (wet === "wood") { this.burst(170 + Math.random() * 60, 0.08, 0.15, "lowpass", 1.4); this.burst(900, 0.03, 0.025); return; } if (wet === "tile") { this.burst(520 + Math.random() * 160, 0.05, 0.1, "bandpass", 1.4); this.burst(200, 0.06, 0.09, "lowpass"); return; } if (wet === "grass") { this.burst(2400 + Math.random() * 900, 0.14, 0.035, "bandpass", 0.6); this.burst(190, 0.08, 0.08, "lowpass"); return; } if (wet === "snow") { this.burst(1500 + Math.random() * 500, 0.13, 0.08, "bandpass", 0.7); this.burst(420, 0.1, 0.09, "lowpass"); return; } wet ? this.burst(900, 0.28, 0.09, "bandpass", 0.8) : this.burst(240 + Math.random() * 120, 0.09, 0.14, "lowpass", 0.7); }
  /** 달리는 차. rpm 0~1, load 는 밟은 정도, v 는 빠르기(m/s). on 이 거짓이면 끈다. */
  engine(on, { rpm = 0, load = 0, v = 0, slip = 0, wet = false, inside = true } = {}) {
    const c = this.ctx; if (!c) return; const t = c.currentTime;
    if (!this.eng) {
      if (!on) return; const out = c.createGain(), lp = c.createBiquadFilter(); out.gain.value = 0; lp.type = "lowpass"; lp.Q.value = 0.8; lp.connect(out).connect(this.out); const o = [[1, "sawtooth", 0.3], [0.5, "triangle", 0.55], [2.01, "square", 0.05]].map(([k, type, g]) => { const s = c.createOscillator(), a = c.createGain(); s.type = type; a.gain.value = g; s.connect(a).connect(lp); s.start(); return [s, k]; });
      const noise = (type, f, q) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; a.gain.value = 0; s.connect(fl).connect(a).connect(this.out); s.start(); return { fl, a }; }; this.eng = { out, lp, o, road: noise("lowpass", 300, 0.5), air: noise("bandpass", 900, 0.5), skid: noise("bandpass", 1150, 5) };
    }
    const e = this.eng, f = 26 + rpm * 84, k = inside ? 0.7 : 1; for (const [s, m] of e.o) s.frequency.setTargetAtTime(f * m, t, 0.07); e.lp.frequency.setTargetAtTime((inside ? 190 : 420) + rpm * 520 + load * 360, t, 0.08); e.out.gain.setTargetAtTime(on ? (0.05 + rpm * 0.05 + load * 0.045) * k : 0, t, on ? 0.1 : 0.25);
    const q = on ? Math.min(1, v / 26) : 0; e.road.a.gain.setTargetAtTime(q * (wet ? 0.3 : 0.2), t, 0.15); e.road.fl.frequency.setTargetAtTime(180 + q * 420 + (wet ? 500 : 0), t, 0.2); e.air.a.gain.setTargetAtTime(q * q * 0.05, t, 0.2); e.skid.a.gain.setTargetAtTime(on ? Math.min(0.11, slip * 0.022) : 0, t, 0.05);
  }
  ignite() { for (let i = 0; i < 5; i++) setTimeout(() => this.burst(210 + i * 12, 0.1, 0.2, "bandpass", 2.5), i * 110); setTimeout(() => this.burst(120, 0.5, 0.35, "lowpass"), 560); }
  carDoor() { this.burst(900, 0.04, 0.12, "bandpass", 2); setTimeout(() => { this.burst(130, 0.22, 0.42, "lowpass"); this.burst(700, 0.06, 0.1); }, 130); }
  locked() { for (let i = 0; i < 2; i++) setTimeout(() => { this.burst(1500, 0.035, 0.16, "bandpass", 3); this.burst(260, 0.07, 0.16, "lowpass"); }, i * 150); }
  crash(k) { this.burst(95, 0.4, 0.5 * k, "lowpass"); this.burst(900, 0.22, 0.28 * k, "bandpass", 0.7); if (k > 0.5) setTimeout(() => this.burst(4200, 0.5, 0.06 * k, "highpass"), 50); }
  horn() { const c = this.ctx; if (!c) return; const t = c.currentTime; for (const f of [392, 494]) { const o = c.createOscillator(), v = c.createGain(), l = c.createBiquadFilter(); o.type = "sawtooth"; o.frequency.value = f; l.type = "lowpass"; l.frequency.value = 1700; v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.07, t + 0.02); v.gain.setValueAtTime(0.07, t + 0.32); v.gain.linearRampToValueAtTime(0.0001, t + 0.42); o.connect(l).connect(v); v.connect(this.out); v.connect(this.rev); o.start(t); o.stop(t + 0.45); } }
  rustle() { this.burst(1800 + Math.random() * 2600, 0.07 + Math.random() * 0.1, 0.05 + Math.random() * 0.05, "bandpass", 0.8); if (Math.random() < 0.35) this.burst(300 + Math.random() * 300, 0.06, 0.09, "lowpass"); }
  gulp() { this.burst(260, 0.1, 0.14, "lowpass", 3); } munch() { this.burst(1400 + Math.random() * 900, 0.07, 0.07, "bandpass", 1.2); }
  /** 손에 든 것에서 나는 소리 */
  hiss(f, dur, g, type = "highpass") { const c = this.ctx; if (!c) return; const n = Math.ceil(dur / 0.06); for (let i = 0; i < n; i++) setTimeout(() => this.burst(f * (0.9 + Math.random() * 0.2), 0.14, g * Math.sin(((i + 1) / (n + 1)) * Math.PI), type, 0.7), i * 60); }
  canPop() { this.burst(2400, 0.03, 0.3, "bandpass", 2); setTimeout(() => this.burst(700, 0.06, 0.18, "bandpass", 2), 45); setTimeout(() => this.hiss(5200, 0.5, 0.05), 40); }
  capTwist() { for (let i = 0; i < 4; i++) setTimeout(() => this.burst(2800 + i * 260, 0.022, 0.1, "bandpass", 4), i * 32); }
  pour(sec) { for (let i = 0; i < sec / 0.085; i++) setTimeout(() => this.burst(420 + i * 34 + Math.random() * 160, 0.075, 0.07, "bandpass", 7), i * 85); }
  slurp() { for (let i = 0; i < 7; i++) setTimeout(() => this.burst(1100 + i * 190, 0.09, 0.05, "bandpass", 2.4), i * 62); }
  spark() { this.burst(4200, 0.03, 0.2, "highpass"); setTimeout(() => this.burst(1700, 0.05, 0.16, "bandpass", 1.6), 26); }
  breath(out) { this.hiss(out ? 1100 : 2300, out ? 0.9 : 0.5, out ? 0.03 : 0.018, "bandpass"); }
  /** 물건이 부딪치는 소리. k 는 세기 */
  knock(kind, k) { if (k < 0.03) return; const b = (...a) => this.burst(...a); if (kind === "can") { b(3300 + Math.random() * 1500, 0.05, 0.2 * k, "bandpass", 9); b(1900, 0.04, 0.12 * k, "bandpass", 6); } else if (kind === "bag") { b(260, 0.14, 0.3 * k, "lowpass"); b(3200, 0.12, 0.05 * k, "bandpass"); } else if (kind === "card") { b(190, 0.1, 0.34 * k, "lowpass", 1.3); b(1100, 0.05, 0.08 * k); } else if (kind === "crate") { b(520, 0.07, 0.3 * k, "bandpass", 3); b(1500, 0.05, 0.14 * k, "bandpass", 3); } else if (kind === "ball") b(150, 0.12, 0.42 * k, "lowpass", 3); else { b(330, 0.09, 0.34 * k, "bandpass", 2.4); b(2300, 0.05, 0.09 * k, "bandpass", 4); } }
  click() { this.burst(2600, 0.025, 0.12, "bandpass", 3); }
  /** 라디오 잡음. 방송이 나오는 동안만 작게 깔린다. */
  static(on) { const c = this.ctx; if (!c) return; if (!this.fuzz) { if (!on) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.frequency.value = 2100; f.Q.value = 0.6; a.gain.value = 0; s.connect(f).connect(a).connect(this.out); s.start(); this.fuzz = a; } if (on) this.burst(2600, 0.16, 0.08, "bandpass", 0.8); this.fuzz.gain.setTargetAtTime(on ? 0.011 : 0, c.currentTime, 0.15); }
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
