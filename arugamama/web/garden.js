/* Рисование сада: песок, камни, мох, деревья, грабли, чернила. */
const rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const isDark = () => document.documentElement.classList.contains("dark");
const pal = () => isDark()
  ? { sand: "#2b2d29", lo: "#191b17", hi: "#474a42", ink: "#bfb0ff", st: "#5d625c", st2: "#80867d", st3: "#3c403b", moss: "#1b2915", m2: "#2a3d20", m3: "#38502b", sh: "#10120e99", wood: "#8a6a45", guide: "#4b5046", r1: "#7a2f38", r2: "#9c4049", r3: "#5a2029", lamp: "#ffd98a", b1: "#4f7040", b2: "#38522d" }
  : { sand: "#e6e4dc", lo: "#bab7aa", hi: "#fbfaf5", ink: "#4a35b8", st: "#6c716c", st2: "#969b93", st3: "#4b504c", moss: "#3c5530", m2: "#4f6e3e", m3: "#66884f", sh: "#5d5c5066", wood: "#b08a5a", guide: "#cbc7ba", r1: "#b03a48", r2: "#cf5a62", r3: "#862634", lamp: "#ffe9b0", b1: "#6f9a58", b2: "#4d7340" };
const GAP = 12, PER = 6;

class Garden {
  constructor(g) { this.g = g; this.W = 0; this.H = 0; }
  unit() { return Math.min(this.W, this.H * 1.3); }
  place(list) { return list.map((o) => ({ ...o, X: o.x * this.W, Y: o.y * this.H, R: o.r * this.unit() * (o.s ?? 1) })); }
  bend(y, x, rs) {
    for (const o of rs) {
      const R = o.R * 1.95, d = y - o.Y, k = (x - o.X) / (R * 1.1 || 1);
      if (R > 1 && Math.abs(k) < 3) y = o.Y + (d < 0 ? -1 : 1) * Math.sqrt(d * d + R * R * Math.exp(-k * k));
    }
    return y;
  }
  blob(o, dx = 0, dy = 0, k = 1) {
    const g = this.g, n = 9, pt = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = o.R * k * (0.84 + 0.26 * rnd(o.seed * 13 + i)); pt.push([o.X + dx + Math.cos(a) * q * 1.12, o.Y + dy + Math.sin(a) * q * 0.8]); }
    g.beginPath();
    for (let i = 0; i <= n; i++) { const a = pt[i % n], b = pt[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; i ? g.quadraticCurveTo(a[0], a[1], mx, my) : g.moveTo(mx, my); }
    g.closePath();
  }
  groove(path, P) { const g = this.g; g.lineWidth = 2; g.strokeStyle = P.lo; path(0); g.lineWidth = 1.3; g.strokeStyle = P.hi; path(1.9); }
  mossAt(X, Y, R, P, seed = 0) { const g = this.g; for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? P.m2 : P.m3; g.beginPath(); g.ellipse(X - R * 0.85 + i * R * 0.2, Y + R * (0.62 + 0.1 * Math.sin(i * 1.1 + seed)), R * 0.17, R * 0.12, 0, 0, 7); g.fill(); } }
  stone(o, P) {
    if (o.R < 1) return; const g = this.g;
    g.fillStyle = P.sh; this.blob(o, o.R * 0.2, o.R * 0.2); g.fill();
    g.save(); this.blob(o); g.fillStyle = P.st; g.fill(); g.clip();
    g.fillStyle = P.st3; this.blob(o, o.R * 0.35, o.R * 0.5, 1); g.fill();
    g.fillStyle = P.st2; this.blob(o, -o.R * 0.3, -o.R * 0.42, 0.82); g.fill();
    for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? P.st3 : P.st2; g.globalAlpha = 0.5; g.beginPath(); g.arc(o.X + (rnd(o.seed + i * 3) - 0.5) * o.R * 1.9, o.Y + (rnd(o.seed + i * 7) - 0.5) * o.R * 1.4, 1 + o.R * 0.025, 0, 7); g.fill(); }
    g.restore(); this.mossAt(o.X, o.Y, o.R, P, o.seed);
  }
  /* клён, бамбук, фонарь, папоротник: каждая практика оставляет в саду своё */
  maple(o, P) {
    const g = this.g, R = o.R * 1.25; g.fillStyle = P.sh; g.beginPath(); g.ellipse(o.X + R * 0.3, o.Y + R * 0.72, R * 1.1, R * 0.26, 0, 0, 7); g.fill();
    g.strokeStyle = P.st3; g.lineCap = "round"; g.lineWidth = R * 0.15; g.beginPath(); g.moveTo(o.X, o.Y + R * 0.7); g.quadraticCurveTo(o.X - R * 0.14, o.Y + R * 0.1, o.X + R * 0.05, o.Y - R * 0.5); g.stroke();
    g.lineWidth = R * 0.08; g.beginPath(); g.moveTo(o.X - R * 0.04, o.Y + R * 0.15); g.quadraticCurveTo(o.X + R * 0.4, o.Y - R * 0.1, o.X + R * 0.55, o.Y - R * 0.45); g.stroke();
    [[-0.5, -0.45, 0.42, 3], [0.55, -0.5, 0.44, 3], [0, -0.55, 0.55, 1], [-0.3, -0.9, 0.42, 1], [0.35, -0.95, 0.44, 1], [0, -1.15, 0.36, 2], [-0.42, -0.7, 0.26, 2], [0.2, -0.8, 0.28, 2]].forEach(([x, y, r, c], i) => {
      g.fillStyle = P["r" + c]; for (let k = 0; k < 6; k++) { const a = k + rnd(o.seed + i) * 6; g.beginPath(); g.ellipse(o.X + R * (x + Math.cos(a) * r * 0.45), o.Y + R * (y + Math.sin(a) * r * 0.3), R * r * 0.5, R * r * 0.36, 0, 0, 7); g.fill(); } });
  }
  bamboo(o, P) {
    const g = this.g, R = o.R * 1.2; g.lineCap = "butt"; g.fillStyle = P.sh; g.beginPath(); g.ellipse(o.X + R * 0.25, o.Y + R * 0.7, R * 0.75, R * 0.2, 0, 0, 7); g.fill();
    [[-0.35, 1.5, 0.11], [0, 1.95, 0.13], [0.34, 1.3, 0.1]].forEach(([x, h, w], i) => {
      for (let k = 0; k < 5; k++) { const y = o.Y + R * (0.7 - (h * k) / 5), hh = (R * h) / 5; g.fillStyle = P.b1; g.fillRect(o.X + R * (x - w / 2), y - hh + 1.5, R * w, hh - 1.5); g.fillStyle = P.b2; g.fillRect(o.X + R * (x + w * 0.12), y - hh + 1.5, R * w * 0.38, hh - 1.5); }
      for (let k = 0; k < 5; k++) { const s = k % 2 ? 1 : -1, y = o.Y + R * (0.7 - h * (0.55 + k * 0.1)); g.fillStyle = k % 2 ? P.b1 : P.b2; g.beginPath(); g.moveTo(o.X + R * x, y); g.quadraticCurveTo(o.X + R * (x + s * 0.2), y - R * 0.16, o.X + R * (x + s * 0.46), y + R * 0.08); g.quadraticCurveTo(o.X + R * (x + s * 0.18), y + R * 0.05, o.X + R * x, y); g.fill(); } });
    this.mossAt(o.X, o.Y, R * 0.8, P);
  }
  lantern(o, P) {
    const g = this.g, R = o.R * 1.1, b = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(o.X + R * x, o.Y + R * y, R * w, R * h); };
    g.fillStyle = P.sh; g.beginPath(); g.ellipse(o.X + R * 0.3, o.Y + R * 0.72, R * 0.8, R * 0.2, 0, 0, 7); g.fill();
    b(P.st, -0.45, 0.5, 0.9, 0.22); b(P.st3, 0.1, 0.5, 0.35, 0.22); b(P.st, -0.16, -0.12, 0.32, 0.64); b(P.st3, 0.04, -0.12, 0.12, 0.64); b(P.st2, -0.4, -0.24, 0.8, 0.14);
    b(P.st, -0.33, -0.72, 0.66, 0.5); b(P.lamp, -0.2, -0.63, 0.4, 0.33); b(P.st3, -0.025, -0.63, 0.05, 0.33);
    g.fillStyle = P.st2; g.beginPath(); g.moveTo(o.X - R * 0.66, o.Y - R * 0.68); g.quadraticCurveTo(o.X - R * 0.22, o.Y - R * 0.84, o.X, o.Y - R * 1.12); g.quadraticCurveTo(o.X + R * 0.22, o.Y - R * 0.84, o.X + R * 0.66, o.Y - R * 0.68); g.closePath(); g.fill();
    g.fillStyle = P.st3; g.beginPath(); g.moveTo(o.X + R * 0.05, o.Y - R * 0.68); g.lineTo(o.X, o.Y - R * 1.12); g.quadraticCurveTo(o.X + R * 0.22, o.Y - R * 0.84, o.X + R * 0.66, o.Y - R * 0.68); g.fill();
    g.fillStyle = P.st; g.beginPath(); g.arc(o.X, o.Y - R * 1.16, R * 0.1, 0, 7); g.fill(); this.mossAt(o.X, o.Y, R * 0.75, P);
  }
  fern(o, P) {
    const g = this.g, R = o.R; g.lineCap = "round"; g.fillStyle = P.sh; g.beginPath(); g.ellipse(o.X + R * 0.15, o.Y + R * 0.5, R * 0.9, R * 0.22, 0, 0, 7); g.fill();
    for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.06 + (0.88 * i) / 8), L = R * (0.85 + 0.35 * rnd(o.seed + i)); g.strokeStyle = [P.m2, P.m3, P.b1][i % 3]; g.lineWidth = R * 0.1; const ex = o.X + Math.cos(a) * L, ey = o.Y + R * 0.45 + Math.sin(a) * L * 0.85; g.beginPath(); g.moveTo(o.X, o.Y + R * 0.45); g.quadraticCurveTo(o.X + Math.cos(a) * L * 0.4, o.Y + R * 0.45 + Math.sin(a) * L * 1.1, ex, ey); g.stroke(); }
    this.mossAt(o.X, o.Y - R * 0.1, R * 0.8, P);
  }
  item(o, P) { this[["stone", "maple", "bamboo", "lantern", "fern"].includes(o.k) ? o.k : "stone"](o, P); }
  sand(P) { const g = this.g, { W, H } = this; g.globalAlpha = 1; g.fillStyle = P.sand; g.fillRect(0, 0, W, H); g.fillStyle = P.lo; g.globalAlpha = 0.55; for (let i = 0; i < (W * H) / 420; i++) g.fillRect(rnd(i) * W, rnd(i + 9999) * H, 1.2, 1.2); g.globalAlpha = 1; }
  edge(P) { const g = this.g, { W, H } = this; for (let i = 0; i < W / 22 + 2; i++) { g.fillStyle = i % 3 ? P.moss : P.m2; g.beginPath(); g.ellipse(i * 22 + 8 * rnd(i), H + 5, 19 + 9 * rnd(i + 3), 11 + 12 * rnd(i + 5), 0, 0, 7); g.fill(); } g.fillStyle = P.moss; g.fillRect(0, H - 4, W, 4); }
  /* p: доля расчёсанного песка; rake: показать грабли */
  scene(list, { p = 1, faint = 1, rake = false, top = 0, picked = null } = {}) {
    if (!this.W) return; const g = this.g, { W, H } = this, P = pal(), rs = this.place(list);
    const n = Math.ceil((H - top) / GAP) + 1, strips = Math.ceil(n / PER), at = p * strips, cur = Math.min(strips - 1, Math.floor(at));
    this.sand(P); g.globalAlpha = faint;
    const span = (k) => { const q = Math.max(0, Math.min(1, at - k)); return k % 2 ? [W * (1 - q), W] : [0, W * q]; };
    for (let i = 0; i < n; i++) {
      const [a, b] = span(Math.floor(i / PER)); if (b - a < 2) continue; const y = top + i * GAP + 5;
      this.groove((o) => { g.beginPath(); let last = 1e9; for (let x = a; x < b + 6; x += 6) { const X = Math.min(x, b), Y = this.bend(y, X, rs) + o; Math.abs(Y - last) > 9 ? g.moveTo(X, Y) : g.lineTo(X, Y); last = Y; } g.stroke(); }, P);
    }
    for (const o of rs) { const [a, b] = span(Math.max(0, Math.min(strips - 1, Math.floor((o.Y - top) / GAP / PER)))); if (o.R > 2 && b > a && o.X >= a && o.X <= b) {
      /* кольца не заходят на соседей */
      const room = Math.min(...rs.map((q) => (q === o ? 1e9 : (Math.hypot(q.X - o.X, q.Y - o.Y) * o.R) / (o.R + q.R))));
      for (const k of [1.32, 1.56, 1.8]) if (o.R * k <= room || k === 1.32) this.groove((d) => { g.beginPath(); g.ellipse(o.X, o.Y + d, o.R * k, o.R * k * 0.95, 0, 0, 7); g.stroke(); }, P);
    } }
    if (picked) { const o = rs.find((q) => q.seed === picked.seed && q.x === picked.x); if (o) { g.globalAlpha = 1; g.strokeStyle = P.ink; g.lineWidth = 3; g.beginPath(); g.ellipse(o.X, o.Y, o.R * 1.32, o.R * 1.25, 0, 0, 7); g.stroke(); } }
    g.globalAlpha = 1; [...rs].sort((a, b) => a.Y - b.Y).forEach((o) => this.item(o, P));
    if (rake && p < 1) { const q = at - cur, x = cur % 2 ? W * (1 - q) : W * q; this.rakeTool(x, this.bend(top + (cur * PER + PER / 2) * GAP, x, rs), cur % 2 ? 1 : -1, P); }
  }
  rakeTool(x, y, d, P) {
    const g = this.g, h = PER * GAP * 0.46; g.lineCap = "round"; g.strokeStyle = P.sh; g.lineWidth = 8; g.beginPath(); g.moveTo(x + 5, y + 6); g.lineTo(x + d * 120 + 5, y + 76); g.stroke();
    g.strokeStyle = P.wood; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d * 120, y + 70); g.stroke(); g.lineWidth = 9; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x, y + h); g.stroke();
    g.lineWidth = 3; for (let i = 0; i < PER; i++) { const Y = y - h + (i * 2 * h) / (PER - 1); g.beginPath(); g.moveTo(x, Y); g.lineTo(x - d * 9, Y + 2); g.stroke(); }
  }
  /* борозды вдоль штриха, для вольного сада */
  furrow(pts, P) {
    const g = this.g; if (pts.length < 2) return; g.lineCap = "butt"; g.lineJoin = "round";
    const line = () => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
    g.strokeStyle = P.sand; g.lineWidth = 56; line();
    const nor = pts.map((q, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(pts.length - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
    for (let k = -2; k <= 2; k++) this.groove((o) => { g.beginPath(); pts.forEach((q, i) => { const X = q[0] + nor[i][0] * k * 11, Y = q[1] + nor[i][1] * k * 11 + o; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); }, P);
  }
  ink(list, color) {
    const g = this.g; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = g.fillStyle = color;
    for (const s of list) { if (s.length < 2) { if (s[0]) { g.beginPath(); g.arc(s[0][0], s[0][1], s[0][2] / 2, 0, 7); g.fill(); } continue; }
      for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i]; g.lineWidth = (a[2] + b[2]) / 2; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
  }
}
