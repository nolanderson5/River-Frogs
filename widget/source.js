__parts(); const PAINT = (() => {
  // Paints a color that is computed for each point, as rows of gradients.
  const shade = (c, x, y, w, h, colorAt, samples = 12000) => {
    const step = Math.max(Math.sqrt(w * h / samples), 0.5), cols = Math.ceil(w / step) + 4, rows = Math.ceil(h / step) + 4;
    const left = x - 2 * step, top = y - 2 * step, hex = Array.from({ length: 256 }, (_, n) => (n + 256).toString(16).slice(1));
    const part = v => hex[v > 0 ? v < 1 ? v * 255 + 0.5 | 0 : 255 : 0];
    // A blur ignores the transform, so it needs the scale.
    const m = c.getTransform(), zoom = Math.hypot(m.c, m.d);
    c.layer({ filter: "blur(" + step * 0.45 * zoom + "px)" }, () => {
      for (let j = 0; j < rows; j++) {
        const row = [];
        for (let i = 0; i <= cols; i++) {
          const p = colorAt(left + i * step, top + (j + 0.5) * step);
          row.push("#" + part(p[0]) + part(p[1]) + part(p[2]));
        }
        // A gradient holds 64 stops.
        for (let from = 0; from < cols; from += 63) {
          const n = Math.min(63, cols - from), start = left + from * step, g = c.createLinearGradient(start, 0, start + n * step, 0);
          for (let i = 0; i <= n; i++) g.addColorStop(i / n, row[from + i]);
          c.fillStyle = g;
          c.fillRect(start, top + j * step, n * step + 1, step + 1);
        }
      }
    });
  };
  const art = (() => {
// COMPOSITION: a tabletop rink seen straight from above. The top lane holds the names and scores, painted under the ice.
// The bottom lane is the game: a groove from goal to goal, and one big rubber puck that carries the win prob.
// LIGHT: one tall window, top left. Boards throw a soft shadow on the ice, the puck a longer one.
// LETTERING: names in Futura, scores in DIN Condensed, as stencils on arena ice. The puck is stamped in white.
// 1. walnut grain that runs along each rail  2. a yellow kick plate inside white boards  3. skate scratches under a wax sheen
// 4. the knurled edge of the puck  5. brass screws whose slots all point a different way
const GROUND = "#3B2417";
const INK = "#1D2B33", SOFT = "#4C5C64", RED = "#C23B35", BLUE = "#2F63A6", BRASS = "#C9A35A";
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return "#" + p.map((v, i) => Math.round(255 * (v + (q[i] - v) * t)).toString(16).padStart(2, "0")).join(""); };
const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, ink = (c, wide, col, p) => { c.lineWidth = wide; c.strokeStyle = col; c.stroke(p); };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const FUT = (size, weight = 600) => weight + " " + size + "px Futura", DIN = size => "700 " + size + "px DIN Condensed";
const put = (c, s, x, y, font, color, max, align = "left") => { c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = "alphabetic"; c.fillText(s, x, y, max); };

// A look for each day of the week (0 is Sunday): the clock's enamel from light to dark, wood, metal, hour marks, the star that turns, and the wall of the mobile.
const GOLD = ["#FFF2C4", "#CFA650", "#8B6526", "#EBCD80", "#C99A3F", "#FFF6E2"], CHROME = ["#FFFFFF", "#B4C0C8", "#66747E", "#E6EDF1", "#A9B7C0", "#FFFFFF"], COPPER = ["#FFE3CC", "#D08A5C", "#7E4325", "#F0B48C", "#CC7F4E", "#FFF0E2"];
const WALNUT = ["#6B4329", "#4E301D", "#3B2417"], TEAK = ["#A5673A", "#824A25", "#643616"], EBONY = ["#40352F", "#2A221E", "#1C1613"], ROSE = ["#74352A", "#54231D", "#3D1713"], ASH = ["#8C6E50", "#6B523A", "#503B28"];
const LOOKS = [
  { en: ["#A3602C", "#6A3916", "#361A0A"], wood: TEAK, metal: GOLD, mark: "wedge", star: { n: 24, b: 0.07, s: 0.8 }, wall: ["#F1E2C2", "#C4521F", "#E9A93B", "#7A3B17", "#F0C979", "#8A5A2A", "#C4521F"], form: 0 },
  { en: ["#2F747A", "#1B525A", "#0E343C"], wood: WALNUT, metal: GOLD, mark: "baton", star: { n: 16, b: 0.055, s: 0.72 }, wall: ["#EDE0C6", "#A8481A", "#D9803C", "#1E5A60", "#E3A63E", "#1E5A60", "#A8481A"], form: 0 },
  { en: ["#8E3C40", "#5E2228", "#32101A"], wood: ROSE, metal: COPPER, mark: "dot", star: { n: 8, b: 0.3, petal: 1, s: 1 }, wall: ["#F0DCCB", "#8C2F33", "#E08A6A", "#C9A24A", "#F0B99A", "#5E2228", "#D9803C"], form: 1 },
  { en: ["#2F5896", "#1B3768", "#0B1B3C"], wood: EBONY, metal: CHROME, mark: "ball", star: { n: 48, b: 0.012, s: 0.7 }, wall: ["#E4E8E6", "#2F5896", "#E3A63E", "#7FA6B8", "#C4521F", "#1B3768", "#7FA6B8"], form: 2 },
  { en: ["#53764A", "#2F4E30", "#152A1B"], wood: ASH, metal: GOLD, mark: "diamond", star: { n: 12, b: 0.09, tw: 0.6, s: 1 }, wall: ["#EFE6C9", "#5C7A3C", "#E3B23E", "#2F4E30", "#D9803C", "#2F4E30", "#A9B665"], form: 1 },
  { en: ["#4C4C50", "#26272A", "#0C0D0F"], wood: ROSE, metal: GOLD, mark: "double", star: { n: 8, b: 0.045, s: 0.55, tip: 1 }, wall: ["#EFE5D2", "#26272A", "#C99A3F", "#A8481A", "#E8CF8E", "#26272A", "#C99A3F"], form: 2 },
  { en: ["#70478A", "#472B5E", "#211133"], wood: WALNUT, metal: COPPER, mark: "petal", star: { n: 12, b: 0.17, petal: 1, s: 0.75 }, wall: ["#F0E2DC", "#70478A", "#E59A5C", "#C2527A", "#F2C56B", "#472B5E", "#E59A5C"], form: 0 },
  // 7: fight night, for a week against the Yeti or the Puckheads
  { en: ["#C2281F", "#7E1414", "#2C0708"], wood: EBONY, metal: GOLD, mark: "star", star: { n: 10, b: 0.15, s: 0.42 }, wall: ["#F3E3C0", "#B3221C", "#E9B23B", "#1F2A38", "#EFC96F", "#7E1414", "#1F2A38"], form: 0, duel: 1 },
];
let TH = LOOKS[1]; const use = look => (TH = LOOKS[look] ?? LOOKS[1]);
function walnut(c, w, h) {
  const x0 = -14, W = w + 28;
  const g = c.createLinearGradient(0, 0, w * 0.5, h);
  g.addColorStop(0, TH.wood[0]); g.addColorStop(0.45, TH.wood[1]); g.addColorStop(1, TH.wood[2]);
  c.fillStyle = g; c.fillRect(x0, -14, W, h + 28);
  c.seed(7);
  const dark = new Path2D(), light = new Path2D(), pores = new Path2D();
  for (let i = 0; i < h / 2.1; i++) {
    const y = i * 2.1 + c.random() * 1.4, p = i % 3 ? dark : light, wob = 2 + 3 * c.random();
    for (let k = 0; k <= 12; k++) { const x = x0 + W * k / 12, yy = y + c.noise(x / 90, y / 26) * wob * 1.6; k ? p.lineTo(x, yy) : p.moveTo(x, yy); }
  }
  for (let i = 0; i < 260; i++) { const x = x0 + c.random() * W, y = c.random() * h; pores.moveTo(x, y); pores.lineTo(x + 3 + c.random() * 8, y + c.random() * 0.6); }
  c.lineCap = "round";
  c.strokeStyle = "rgba(28,14,7,.34)"; c.lineWidth = 0.7; c.stroke(dark);
  c.strokeStyle = "rgba(214,152,98,.2)"; c.lineWidth = 0.9; c.stroke(light);
  c.strokeStyle = "rgba(20,9,4,.45)"; c.lineWidth = 0.4; c.stroke(pores);
}
function screw(c, x, y, turn) {
  c.save(); c.translate(x, y);
  disc(c, 0.4, 0.7, 3.3, "rgba(0,0,0,.45)");
  const g = c.createRadialGradient(-1, -1.1, 0, 0, 0, 3.2); g.addColorStop(0, "#FFF0C2"); g.addColorStop(0.5, BRASS); g.addColorStop(1, "#7A5A24");
  disc(c, 0, 0, 2.9, g);
  c.rotate(turn); c.strokeStyle = "rgba(60,38,8,.85)"; c.lineWidth = 0.9; c.beginPath(); c.moveTo(-2.1, 0); c.lineTo(2.1, 0); c.stroke();
  c.restore();
}
// The sheet of ice with its boards. marks() paints what lies under the wax.
function sheet(c, x, y, w, h, r, marks) {
  c.save(); c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 5; c.shadowOffsetY = 1.5;
  rr(c, x - 4.6, y - 4.6, w + 9.2, h + 9.2, r + 4.6); c.fillStyle = "#1A0F09"; c.fill(); c.restore();
  const b = c.createLinearGradient(x, y, x + w * 0.3, y + h); b.addColorStop(0, "#FFFFFF"); b.addColorStop(1, "#C9CFD0");
  rr(c, x - 3.8, y - 3.8, w + 7.6, h + 7.6, r + 3.8); c.fillStyle = b; c.fill();
  rr(c, x - 1.1, y - 1.1, w + 2.2, h + 2.2, r + 1.1); c.fillStyle = "#E2B437"; c.fill();
  c.save(); rr(c, x, y, w, h, r); c.clip();
  shade(c, x, y, w, h, (px, py) => {
    const u = (px - x) / w, v = (py - y) / h, far = 1 - 0.035 * u - 0.045 * v, cloud = c.noise(px / 46, py / 30) * 0.012;
    const e = Math.min(1, Math.max(0, Math.hypot((u - 0.5) * 1.7, (v - 0.42) * 1.5) - 0.42) ** 1.5); return [0.965 * far + cloud - 0.34 * e, 0.978 * far + cloud - 0.2 * e, 0.985 * far + cloud - 0.07 * e];
  }, 2600);
  marks();
  // Skate scratches: long shallow arcs, most of them faint.
  c.seed(21);
  const cut = new Path2D(), snow = new Path2D();
  for (let i = 0; i < Math.round(w * h / 420); i++) {
    const px = x + c.random() * w, py = y + c.random() * h, q = 18 + c.random() * 60, a = c.random() * 6.28, s = 0.2 + c.random() * 0.5, p = i % 3 ? snow : cut;
    p.moveTo(px + q * Math.cos(a), py + q * Math.sin(a) * 0.7); p.ellipse(px, py, q, q * 0.7, 0, a, a + s);
  }
  ink(c, 0.45, "rgba(255,255,255,.75)", snow); c.strokeStyle = "rgba(88,120,138,.2)"; c.stroke(cut);
  // The window lies on the wax as 2 slanted panes.
  c.save(); c.globalCompositeOperation = "screen"; c.filter = "blur(5px)";
  for (const [k, n] of [[0.1, 0.13], [0.27, 0.06]]) { c.beginPath(); c.moveTo(x + w * k, y); c.lineTo(x + w * (k + n), y); c.lineTo(x + w * (k + n) - h * 0.42, y + h); c.lineTo(x + w * k - h * 0.42, y + h); c.closePath(); c.fillStyle = "rgba(255,255,255,.34)"; c.fill(); }
  c.restore();
  c.save(); c.filter = "blur(3px)"; c.lineWidth = 7; c.strokeStyle = "rgba(24,48,64,.34)"; rr(c, x - 3, y - 3, w + 9, h + 9, r + 3); c.stroke(); c.restore();
  c.restore();
}
function goal(c, x, y, dir, s, lit, turn) {   // dir 1: opens to the right (or down, with turn)
  c.save(); c.translate(x, y); if (turn) c.rotate(Math.PI / 2); c.scale(dir * s, s);
  c.beginPath(); c.arc(0, 0, 17, -Math.PI / 2, Math.PI / 2); c.closePath(); c.fillStyle = "rgba(86,160,212,.38)"; c.fill(); c.strokeStyle = RED; c.lineWidth = 1.1; c.stroke();
  c.fillStyle = "rgba(30,48,60,.16)"; rr(c, -9, -10, 10, 22, 4); c.fill();
  rr(c, -9, -11, 10, 22, [5, 0, 0, 5]); c.fillStyle = "rgba(250,252,252,.9)"; c.fill();
  c.save(); c.clip(); const net = new Path2D(); for (let i = -14; i < 26; i += 2.6) { net.moveTo(-10, i - 6); net.lineTo(2, i + 6); net.moveTo(-10, i + 6); net.lineTo(2, i - 6); } ink(c, 0.45, "rgba(60,78,88,.55)", net); c.restore();
  c.lineWidth = 1.9; c.strokeStyle = lit ? "#FF3B2F" : RED; c.lineJoin = "round"; c.beginPath(); c.moveTo(0.6, -11); c.lineTo(-4, -11); c.quadraticCurveTo(-9, -11, -9, -6); c.lineTo(-9, 6); c.quadraticCurveTo(-9, 11, -4, 11); c.lineTo(0.6, 11); c.stroke();
  c.lineWidth = 0.6; c.strokeStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.moveTo(0, -11.5); c.lineTo(-4, -11.5); c.stroke();
  c.restore();
  if (lit) { const g = c.createRadialGradient(x, y, 0, x, y, 40 * s); g.addColorStop(0, "rgba(255,70,50,.55)"); g.addColorStop(1, "rgba(255,70,50,0)"); disc(c, x, y, 40 * s, g); }
}
// The slot in the ice from goal to goal: my color behind the puck, theirs ahead of it.
function groove(c, x0, y0, x1, y1, t, d, wide) {
  const mx = x0 + (x1 - x0) * t, my = y0 + (y1 - y0) * t; c.save(); c.lineCap = "round";
  c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = wide + 1.6; c.beginPath(); c.moveTo(x0 + 0.5, y0 + 0.9); c.lineTo(x1 + 0.5, y1 + 0.9); c.stroke();
  c.strokeStyle = "#27343B"; c.lineWidth = wide + 0.8; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = mix(d.colorB, "#FFFFFF", 0.22); c.lineWidth = wide - 1; c.beginPath(); c.moveTo(mx, my); c.lineTo(x1, y1); c.stroke();
  c.strokeStyle = mix(d.colorA, "#FF9A4A", 0.25); c.beginPath(); c.moveTo(x0, y0); c.lineTo(mx, my); c.stroke();
  c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x0, y0 - 1.1); c.lineTo(x1, y1 - 1.1); c.stroke();
  c.restore(); return [mx, my];
}
function puck(c, x, y, r, d, big, low) {
  c.save(); c.filter = "blur(3.5px)"; c.fillStyle = "rgba(14,32,44,.5)"; c.beginPath(); c.ellipse(x + 2.6, y + 4.4, r * 1.02, r, 0, 0, 7); c.fill(); c.restore();
  const side = c.createLinearGradient(x - r, y - r, x + r, y + r); side.addColorStop(0, "#5A6268"); side.addColorStop(0.35, "#22272B"); side.addColorStop(1, "#090B0D");
  disc(c, x, y, r, side);
  const teeth = new Path2D(); for (let i = 0; i < 84; i++) { const a = i / 84 * 6.2832; teeth.moveTo(x + Math.cos(a) * (r - 2.6), y + Math.sin(a) * (r - 2.6)); teeth.lineTo(x + Math.cos(a + 0.05) * (r - 0.3), y + Math.sin(a + 0.05) * (r - 0.3)); }
  ink(c, 0.6, "rgba(190,205,214,.32)", teeth);
  const top = c.createLinearGradient(x - r * 0.7, y - r * 0.8, x + r * 0.6, y + r * 0.8); top.addColorStop(0, "#3C4348"); top.addColorStop(0.5, "#1C2023"); top.addColorStop(1, "#121517");
  disc(c, x, y, r - 3, top);
  c.lineWidth = 1.7; c.strokeStyle = mix(d.colorA, "#FF9A4A", 0.45); c.beginPath(); c.arc(x, y, r - 4.9, 0, 7); c.stroke();
  c.lineWidth = 0.7; c.strokeStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(x, y, r - 0.9, 3.5, 5.1); c.stroke();
  const room = (r - 7) * 2;
  if (d.sub) { put(c, d.puck, x, y + big * 0.12, FUT(big, 700), "#FFFFFF", room, "center"); put(c, d.sub, x, y + big * 0.12 + low * 0.92, FUT(low, 600), "#D9E1E4", room, "center"); }
  else put(c, d.puck, x, y + big * 0.35, FUT(big, 700), "#FFFFFF", room, "center");
}
// A rink that lies flat: my end at the left, theirs at the right.
function wash(c, x, y, w, h, d) { const R = Math.min(w * 0.5, h * 1.1); c.save(); c.globalCompositeOperation = "multiply"; halo(c, x, y + h * 0.35, R, 0.42, rgb(pale(d.colorA))); halo(c, x + w, y + h * 0.35, R, 0.42, rgb(pale(d.colorB))); c.restore(); }
function rink(c, x, y, w, h, d, o) {
  const mid = x + w / 2, ly = y + h - o.lane, t = Math.max(0, Math.min(1, d.win / 100)), pad = o.pad;
  sheet(c, x, y, w, h, o.round, () => { wash(c, x, y, w, h, d);
    c.lineWidth = 3.4; c.strokeStyle = "rgba(47,99,166,.42)"; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(mid + k * w * 0.17, ly - o.puck - 7); c.lineTo(mid + k * w * 0.17, y + h); c.stroke(); }
    c.lineWidth = 2.6; c.strokeStyle = "rgba(194,59,53,.62)"; c.beginPath(); c.moveTo(mid, d.paceA ? y + (o.line ?? o.score) + 5 : y); c.lineTo(mid, y + h); c.stroke();
    c.lineWidth = 1.3; c.strokeStyle = "rgba(47,99,166,.55)"; c.beginPath(); c.arc(mid, ly, o.puck + 6, 0, 7); c.stroke();
    c.lineWidth = 1.1; c.strokeStyle = "rgba(194,59,53,.4)"; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(mid + k * (w / 2 - 17), ly - o.puck - 4); c.lineTo(mid + k * (w / 2 - 17), y + h); c.stroke(); }
  });
  goal(c, x + 17, ly, 1, o.net, d.puck === "Lost"); goal(c, x + w - 17, ly, -1, o.net, d.puck === "Won");
  const room = w / 2 - pad - 11;
  const side = (name, score, pace, color, on, sx, align) => {
    put(c, name, sx, y + o.name, FUT(o.nameSize, 600), INK, room, align);
    c.save(); if (on) { c.shadowColor = "rgba(255,255,255,.9)"; c.shadowBlur = 0; c.shadowOffsetY = 1; } put(c, score, sx, y + o.score, DIN(o.scoreSize), on ? color : mix(color, "#5C6A72", 0.12), room - (pace ? o.gap : 0), align); c.restore();
  };
  side(d.me, d.a, d.paceA, d.colorA, d.ahead >= 0, x + pad, "left");
  if (d.paceA && o.line) put(c, "on pace " + d.paceA + " – " + d.paceB, mid, y + o.line, FUT(o.paceSize, 600), INK, 150, "center");
  else if (d.paceA) { put(c, "on pace", mid, y + o.score - 3 - o.paceSize * 1.15, FUT(o.wordSize, 500), "#3E4A50", 80, "center"); put(c, d.paceA + " – " + d.paceB, mid, y + o.score - 3, FUT(o.paceSize, 600), INK, o.gap * 2, "center"); }
  if (d.opp) side(d.opp, d.b, d.paceB, d.colorB, d.ahead <= 0, x + w - pad, "right");
  const a = x + 20 + o.puck * 0.55, b = x + w - 20 - o.puck * 0.55, [px, py] = groove(c, a, ly, b, ly, t, d, 7.4);
  puck(c, px, py, o.puck, d, o.big, o.low);
}
// A panel of the clock's enamel in a thin brass frame.
function card(c, x, y, w, h) {
  bezel(c, x + 2, y + 2, w - 4, h - 4, 12); c.save(); rr(c, x + 2, y + 2, w - 4, h - 4, 12); c.clip();
  const g = c.createLinearGradient(x, y, x + w * 0.35, y + h); const [, E1, E2] = TH.en; g.addColorStop(0, E1); g.addColorStop(0.45, mix(E1, E2, 0.7)); g.addColorStop(1, mix(E2, "#000000", 0.25)); c.fillStyle = g; c.fillRect(x, y, w, h);
  c.lineWidth = 5; c.strokeStyle = "rgba(0,10,13,.3)"; rr(c, x + 1, y + 1, w - 1, h - 1, 13); c.stroke(); c.restore();
}
const rgb = col => hex(col).map(v => Math.round(v * 255)).join();
function rows(c, x, y, w, pitch, list) {
  list.forEach((p, i) => {
    const cy = y + pitch * i + pitch / 2;
    c.strokeStyle = "rgba(207,224,216,.17)"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y + pitch * i); c.lineTo(x + w, y + pitch * i); c.stroke();
    const col = p.c ?? p.color, q = hex(col), R = Math.min(11.5, pitch / 2 - 3.4), dx = x + 11.5, far = p.where ? 100 : 40;
    disc(c, dx + 0.6, cy + 1.3, R, "rgba(0,8,10,.5)"); const g = c.createRadialGradient(dx - 4, cy - 5, 0, dx - 4, cy - 5, R * 2.1); g.addColorStop(0, mix(col, "#FFFFFF", 0.3)); g.addColorStop(0.45, col); g.addColorStop(1, mix(col, "#000000", 0.25)); disc(c, dx, cy, R, g); c.lineWidth = 0.8; c.strokeStyle = "rgba(255,246,226,.38)"; c.beginPath(); c.arc(dx, cy, R - 0.3, 0, 7); c.stroke();
    put(c, p.no ? String(p.no) : p.points.replace("+", ""), dx, cy + 5.2, DIN(p.no ? 15.5 : 14), q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11 > 0.6 ? "#14181A" : "#FFFFFF", R * 2 - 3, "center");
    put(c, p.name, x + 30, cy + 4.8, FUT(14, 600), CREAM, w - 44 - far - (p.where ? 42 : 0)); put(c, p.where || p.day, x + w - (p.where ? 42 : 0), cy + 4.6, FUT(13, 500), TAN, far, "right"); if (p.where) put(c, p.points, x + w, cy + 6.6, DIN(19), p.mine ? pale(p.color) : CREAM, 40, "right");
  });
}
// Points by night as lacquered pegs. What is still to come stands pale on top.
function pegs(c, x, y, w, h, d) {
  const base = y + h - 17, tall = h - 21, top = Math.max(20, ...d.nights.flatMap(n => [n.a + n.pa, n.b + n.pb])), step = w / 7, wide = Math.min(11, step * 0.27);
  c.strokeStyle = "rgba(207,224,216,.45)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, base + 0.5); c.lineTo(x + w, base + 0.5); c.stroke();
  d.nights.forEach((n, i) => {
    const mx = x + step * (i + 0.5);
    [[n.a, n.pa, pale(d.colorA), -1], [n.b, n.pb, pale(d.colorB), 1]].forEach(([got, more, color, k]) => {
      const px = mx + k * (wide / 2 + 1.3) - wide / 2, all = (got + more) / top * tall, solid = got / top * tall;
      if (all < 1) { disc(c, px + wide / 2, base - 3, 2, "rgba(207,224,216,.3)"); return; }
      const H = Math.max(all, 4);
      c.save(); rr(c, px, base - H, wide, H, [wide / 2, wide / 2, 0, 0]); c.clip();
      c.fillStyle = mix(color, mix(TH.en[1], TH.en[2], 0.6), 0.62); c.fillRect(px, base - H, wide, H);
      if (solid > 0) { c.fillStyle = color; c.fillRect(px, base - solid, wide, solid); }
      c.fillStyle = "rgba(255,255,255,.38)"; c.fillRect(px + wide * 0.18, base - H, wide * 0.2, H); c.fillStyle = "rgba(20,10,0,.2)"; c.fillRect(px + wide * 0.76, base - H, wide * 0.24, H); c.restore();
    });
    put(c, n.day, mx, base + 13.5, FUT(12, 500), TAN, step - 2, "center");
  });
}
// Before the games the whole widget is a desk clock in the walnut case of the rink. Hour marks run round its border,
// and an orange line runs from now to the puck drop, as on a 12 hour dial. The large digits in the middle are live.
const CREAM = "#FBF0DA", TAN = "#CFE0D8", GLOW = "#FF9A4E";
const FACES = { small: [12, 12, 138, 138], medium: [12, 12, 318, 138], large: [12, 12, 318, 166], tall: [12, 12, 318, 190] };
// The point at a clock angle on a rounded border, q points inside the face.
function edge(f, a, q) {
  const u = Math.sin(a), v = -Math.cos(a), W = f[2] / 2 - q, H = f[3] / 2 - q, R = Math.max(4, 28 - q);
  let t = Math.min(W / Math.max(1e-6, Math.abs(u)), H / Math.max(1e-6, Math.abs(v)));
  const cx = W - R, cy = H - R; if (Math.abs(u * t) > cx && Math.abs(v * t) > cy) { const b = Math.abs(u) * cx + Math.abs(v) * cy; t = b + Math.sqrt(Math.max(0, b * b - (cx * cx + cy * cy - R * R))); }
  return [f[0] + f[2] / 2 + u * t, f[1] + f[3] / 2 + v * t];
}
function marks(c, f, hours) {
  const [, , , , M, L] = TH.metal, k = TH.mark; if (k === "baton") { ink(c, 3.8, M, hours); ink(c, 1.7, L, hours); return; }
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.2832, [x0, y0] = edge(f, a, 2.6), [x1, y1] = edge(f, a, 9.4), l = Math.hypot(x1 - x0, y1 - y0), big = i % 3 ? 1 : 1.25; c.save(); c.translate((x0 + x1) / 2, (y0 + y1) / 2); c.rotate(Math.atan2(y1 - y0, x1 - x0)); c.scale(big, big); const h = l / 2;
    if (k === "dot") { disc(c, 0, 0, 2.9, M); disc(c, 0, 0, 1.6, L); }
    else if (k === "ball") { shape(c, "M" + -h + " 0H" + h, null, L, 1); disc(c, h - 1, 0, 2.4, M); disc(c, h - 1.4, -0.5, 1.1, L); }
    else if (k === "diamond") { shape(c, "M" + -h + " 0L0 -2.7L" + h + " 0L0 2.7Z", M); shape(c, "M" + -h * 0.5 + " 0L0 -1.2L" + h * 0.5 + " 0L0 1.2Z", L); }
    else if (k === "star") { let p = ""; for (let j = 0; j < 10; j++) { const u = j * 0.62832, q = (j % 2 ? 0.42 : 1) * h * 1.15; p += (j ? "L" : "M") + Math.cos(u) * q + " " + Math.sin(u) * q; } shape(c, p + "Z", M); disc(c, 0, 0, h * 0.28, L); }
    else if (k === "double") shape(c, "M" + -h + " -1.7H" + h + "M" + -h + " 1.7H" + h, null, L, 1.3);
    else if (k === "petal") { shape(c, "M" + -h + " 0Q0 -4.6 " + h + " 0Q0 4.6 " + -h + " 0Z", M); shape(c, "M" + -h * 0.6 + " 0H" + h * 0.6, null, L, 0.9); }
    else { shape(c, "M" + -h + " -3.1L" + h + " 0L" + -h + " 3.1Z", M); shape(c, "M" + -h * 0.8 + " -1.2L" + h * 0.4 + " 0L" + -h * 0.8 + " 1.2Z", L); }
    c.restore();
  }
}
function face(c, f) {
  const [x, y, w, h] = f, mx = x + w / 2, my = y + h / 2;
  c.save(); c.shadowColor = "rgba(0,0,0,.65)"; c.shadowBlur = 5; c.shadowOffsetY = 1.5; rr(c, x - 3.4, y - 3.4, w + 6.8, h + 6.8, 31.4); c.fillStyle = "#160C06"; c.fill(); c.restore();
  const b = c.createLinearGradient(x, y, x + w * 0.7, y + h); for (const [k, col] of [[0, TH.metal[0]], [0.25, TH.metal[1]], [0.5, TH.metal[2]], [0.75, TH.metal[3]], [1, TH.metal[1]]]) b.addColorStop(k, col);
  rr(c, x - 2.6, y - 2.6, w + 5.2, h + 5.2, 30.6); c.fillStyle = b; c.fill();
  c.save(); rr(c, x, y, w, h, 28); c.clip();
  // Sunburst enamel: light turns round the middle of the face.
  const sun = c.createConicGradient(-2.4, mx, my); for (const [k, u, t] of [[0, 0, 0], [0.1, 0, 0.8], [0.27, 1, 0.85], [0.42, 0, 0.75], [0.52, 0, 0.35], [0.63, 1, 0.55], [0.8, 1, 1], [0.92, 0, 0.7], [1, 0, 0]]) sun.addColorStop(k, mix(TH.en[u], TH.en[u + 1], t));
  c.fillStyle = sun; c.fillRect(x, y, w, h);
  c.seed(9); const fine = new Path2D(), dark = new Path2D(); for (let i = 0; i < 320; i++) { const a = c.random() * 6.2832, p = i % 2 ? fine : dark; p.moveTo(mx + Math.cos(a) * 6, my + Math.sin(a) * 6); p.lineTo(mx + Math.cos(a) * w, my + Math.sin(a) * w); }
  ink(c, 0.4, "rgba(190,236,236,.075)", fine); c.strokeStyle = "rgba(0,14,18,.12)"; c.stroke(dark);
  c.save(); c.translate(mx, my); c.scale(w / h, 1); const deep = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.5); const dk = rgb(mix(TH.en[2], "#000000", 0.25)); deep.addColorStop(0, "rgba(" + dk + ",.72)"); deep.addColorStop(0.7, "rgba(" + dk + ",.6)"); deep.addColorStop(1, "rgba(" + dk + ",.14)"); c.fillStyle = deep; c.fillRect(-w, -h, w * 2, h * 2); c.restore();
  c.save(); c.filter = "blur(3px)"; c.lineWidth = 7; c.strokeStyle = "rgba(0,10,13,.6)"; rr(c, x - 3, y - 3, w + 9, h + 9, 31); c.stroke(); c.restore();
  c.restore();
  const minutes = new Path2D(), hours = new Path2D();
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, p = i % 5 ? minutes : hours, [x0, y0] = edge(f, a, 3), [x1, y1] = edge(f, a, i % 5 ? 5.4 : 8.6); p.moveTo(x0, y0); p.lineTo(x1, y1); }
  c.lineCap = "butt"; ink(c, 0.7, "rgba(251,240,218,.5)", minutes); marks(c, f, hours);
  rr(c, x + 13, y + 13, w - 26, h - 26, 15); c.lineWidth = 5; c.strokeStyle = "rgba(0,14,18,.42)"; c.stroke(); c.lineWidth = 0.6; c.strokeStyle = "rgba(251,240,218,.2)"; c.stroke();
}
// The orange line from now to the puck drop, with a puck at its end. It is drawn anew every 10 minutes.
function arc(c, f, d) {
  const line = new Path2D(), n = Math.max(2, Math.ceil(d.span / 0.02)); for (let i = 0; i <= n; i++) { const p = edge(f, d.from + d.span * i / n, 13); i ? line.lineTo(...p) : line.moveTo(...p); }
  c.lineCap = "round"; c.lineJoin = "round"; ink(c, 11, "rgba(255,126,44,.16)", line); ink(c, 7, "rgba(255,126,44,.3)", line); ink(c, 3.6, "#FF8E3E", line); ink(c, 1, "#FFD9A8", line);
  const [ax, ay] = edge(f, d.from, 13), [bx, by] = edge(f, d.from + d.span, 13);
  disc(c, ax, ay, 3.3, CREAM); disc(c, bx, by, 5.4, "#0B0E10"); c.strokeStyle = CREAM; c.lineWidth = 1.5; c.stroke();
}
// A team's color as it glows on the dark enamel: full strength, a little lifted.
const pale = color => { const p = hex(color), m = Math.max(...p); return mix("#" + p.map(v => Math.round(v / m * 236).toString(16).padStart(2, "0")).join(""), "#FFF3E0", 0.36); };
// The win prob as an inlaid bar: my color up to the puck, theirs after it.
function tug(c, x, y, w, d) {
  const at = x + w * Math.max(0.03, Math.min(0.97, d.win / 100)), l = (a, b, wide, col) => { c.lineCap = "round"; c.lineWidth = wide; c.strokeStyle = col; c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); };
  l(x, x + w, 8.6, "rgba(0,12,16,.6)"); l(at, x + w, 5, pale(d.colorB)); l(x, at, 5, pale(d.colorA)); disc(c, at + 0.6, y + 1.4, 7.6, "rgba(0,8,10,.5)"); disc(c, at, y, 7, CREAM); disc(c, at, y, 5.4, "#0B0E10");
}
function lights(c, f, d) {
  const [x, y, w, h] = f, R = Math.min(w * 0.46, h * 0.95); c.save(); rr(c, x, y, w, h, 28); c.clip(); c.globalCompositeOperation = "screen"; halo(c, x + 8, y + h * 0.5, R, 0.24, rgb(pale(d.colorA))); halo(c, x + w - 8, y + h * 0.5, R, 0.2, rgb(pale(d.colorB))); c.restore();
}
const lit = (c, s, x, y, font, col, max, al = "left") => { c.save(); c.shadowColor = col; c.shadowBlur = 7; put(c, s, x, y, font, col, max, al); c.restore(); };
function before(c, f, d, o) {
  const [x, y, w, h] = f, mid = x + w / 2, L = x + 26, R = x + w - 26, W = R - L, at = v => y + v; face(c, f); lights(c, f, d);
  const win = d.puck + (d.sub && " " + d.sub), pace = d.paceA ? "pace " + d.paceA + " – " + d.paceB : "";
  if (o.flat && d.opp.length < 14) duel(c, mid, at(29), 0.72);
  if (o.flat) {   // medium: a scoreboard, the scores at both sides of the countdown
    put(c, d.me, L, at(34), FUT(14, 600), CREAM, W / 2 - 6); put(c, d.opp, R, at(34), FUT(14, 600), CREAM, W / 2 - 6, "right");
    lit(c, d.a, L, at(71), DIN(33), pale(d.colorA), 58); lit(c, d.b, R, at(71), DIN(33), pale(d.colorB), 58, "right");
    put(c, "puck drop " + d.drop, mid, at(88), FUT(13.5, 700), GLOW, 160, "center"); tug(c, L + 4, at(99), W - 8, d);
    put(c, win, L, at(119), FUT(14, 700), "#FFFFFF", W / 2 - 6); put(c, pace, R, at(119), FUT(13.5, 500), TAN, W / 2 - 6, "right"); return;
  }
  put(c, "puck drop " + d.drop, L, at(o.top), FUT(o.word, 700), GLOW, W / 2); put(c, pace, R, at(o.top), FUT(o.word, 500), TAN, W / 2 - 10, "right");
  lit(c, d.a, L, at(o.score), DIN(o.size), pale(d.colorA), 86); lit(c, d.b, R, at(o.score), DIN(o.size), pale(d.colorB), 86, "right"); put(c, win, mid, at(o.score - 1), FUT(o.big, 700), "#FFFFFF", W - 176, "center");
  tug(c, L + 4, at(o.score + 12), W - 8, d); put(c, d.me, L, at(o.score + 33), FUT(o.word + 0.5, 600), CREAM, W / 2 - 6); put(c, d.opp, R, at(o.score + 33), FUT(o.word + 0.5, 600), CREAM, W / 2 - 6, "right");
}
// Two crossed sticks over a puck: the sign of a rivalry week.
function duel(c, x, y, s) { if (!TH.duel) return; c.save(); c.translate(x, y); c.scale(s, s); for (const q of [1, -1]) { c.save(); c.scale(q, 1); shape(c, "M9 -11L-6 7Q-7 9 -10 9H-13", null, "rgba(20,4,4,.7)", 4.6); shape(c, "M9 -11L-6 7Q-7 9 -10 9H-13", null, TH.metal[1], 2.9); shape(c, "M9 -11L6.6 -8", null, CREAM, 2.9); c.restore(); } shape(c, "M-4 9.5H4V12.5H-4Z", "#0B0E10", CREAM, 0.8); c.restore(); }
const MID = { flat: 1 }, HIGH = { top: 38, word: 14.5, score: 134, size: 42, big: 22 }, TOP = { top: 35, word: 14, score: 113, size: 35, big: 18 };
const LONG = { lane: 32, puck: 25, net: 1, round: 26, pad: 14, name: 23, nameSize: 15, score: 65, scoreSize: 45, gap: 40, paceSize: 14, wordSize: 13, big: 17, low: 13 };
const WIDE = { lane: 38, puck: 29, net: 1.12, round: 34, pad: 16, name: 27, nameSize: 16, score: 76, scoreSize: 52, gap: 42, paceSize: 15, wordSize: 13, big: 20, low: 14 };
const DEEP = { lane: 43, puck: 32, net: 1.28, round: 34, pad: 16, name: 28, nameSize: 18, score: 81, scoreSize: 57, gap: 0, paceSize: 14, wordSize: 14, big: 23, low: 15, line: 99 };
const paint = d => d.plays.map(p => ({ ...p, color: p.mine ? d.colorA : d.colorB }));
const shape = (c, d, fill, line, wide = 0.45) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (line) { c.strokeStyle = line; c.lineWidth = wide; c.lineCap = c.lineJoin = "round"; c.stroke(p); } };
// The wall behind the hanging mobile: flat mid-century shapes on plaster, mustard in the evening.
function wall(c, x, y, w, h, d) {
  const eve = d.pond.k !== "day", [plain, A, B, C, D, E, F] = TH.wall, base = eve ? mix(D, "#B98A4A", 0.45) : plain, X = u => x + u * w / 314, soft = (col, t = 0.25) => mix(col, base, t); bezel(c, x, y, w, h, 14); c.save(); rr(c, x, y, w, h, 14); c.clip();
  c.fillStyle = base; c.fillRect(x, y, w, h); c.lineCap = "butt";
  const swell = (pts, col) => { const [a, b, m1, e] = pts; c.fillStyle = col; c.beginPath(); c.moveTo(X(a), y + h); c.quadraticCurveTo(X(b), y + m1, X(314), y + e); c.lineTo(x + w, y + h); c.closePath(); c.fill(); };
  if (TH.form === 0) {   // a sun, a rainbow, two hills
    disc(c, X(222), y + 50, 45, soft(eve ? plain : B, eve ? 0.5 : 0.05)); [[84, A], [67, B], [50, C], [33, D]].forEach(([r, col]) => { c.lineWidth = 12; c.strokeStyle = soft(col, 0.35); c.beginPath(); c.arc(X(0), y + h, r, -1.5708, 0); c.stroke(); });
    swell([176, 250, 70, 88], soft(E)); swell([244, 288, 92, 101], soft(F, 0.3));
  } else if (TH.form === 1) {   // rows of half and quarter rounds, like printed tiles
    const T = w / 8, cols = [A, B, C, D, E, F]; for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) { const u = x + i * T, v = y + h - (k + 1) * T, n = i * 5 + k * 3; if (k && i > 1 && i < 6) continue; c.fillStyle = soft(cols[n % 6], 0.3); c.beginPath(); if (n % 3 === 0) { c.moveTo(u, v + T); c.arc(u, v + T, T, -1.5708, 0); } else if (n % 3 === 1) c.arc(u + T / 2, v + T, T / 2, Math.PI, 0); else { c.moveTo(u + T, v + T); c.arc(u + T, v + T, T, Math.PI, 4.7124); } c.closePath(); c.fill(); }
    disc(c, X(157), y + 40, 34, soft(B, 0.45));
  } else {   // boomerangs and long ovals
    c.lineCap = "round"; [[40, 34, A], [150, 86, B], [262, 40, C], [212, 100, D]].forEach(([u, v, col], i) => { c.save(); c.translate(X(u), y + v); c.rotate([0.5, -0.4, 2.6, 0.9][i]); shape(c, "M-46 14Q-6 -34 44 6Q52 16 40 16Q-2 -6 -36 24Q-50 28 -46 14Z", soft(col, 0.3)); c.restore(); });
    for (const [u, v, col] of [[84, 98, E], [300, 92, F], [104, 24, D]]) { c.fillStyle = soft(col, 0.35); c.beginPath(); c.ellipse(X(u), y + v, 24, 10, -0.5, 0, 7); c.fill(); }
  }
  const star = (u, v, R) => { const p = new Path2D(); for (let i = 0; i < 8; i++) { const a = i * 0.7854, q = i % 2 ? R * 0.55 : R; p.moveTo(X(u), y + v); p.lineTo(X(u) + Math.sin(a) * q, y + v - Math.cos(a) * q); } c.lineCap = "round"; ink(c, 1, mix(A, "#1A0E06", 0.35), p); disc(c, X(u), y + v, 1.7, A); }; star(18, 20, 9); star(293, 25, 11); star(120, 106, 7);
  c.seed(5); const p = new Path2D(); for (let i = 0; i < 700; i++) { const a = x + c.random() * w, b = y + c.random() * h; p.moveTo(a, b); p.lineTo(a + 0.1, b); } c.lineCap = "round"; ink(c, 0.9, "rgba(90,56,20,.12)", p);
  c.filter = "blur(2.4px)"; c.lineWidth = 6; c.strokeStyle = "rgba(40,22,6,.42)"; rr(c, x - 2, y - 2, w + 6, h + 6, 16); c.stroke(); c.restore();
}
// One wire arm of the mobile, W long, bent like a bow; it turns round the middle of its picture.
function arm(c, w, h) { c.lineCap = "round"; c.shadowColor = "rgba(50,26,6,.4)"; c.shadowBlur = 2; c.shadowOffsetX = 3; c.shadowOffsetY = 5; c.lineWidth = 1.5; c.strokeStyle = "#221C18"; c.beginPath(); c.moveTo(4, h / 2 + 3); c.quadraticCurveTo(w / 2, h / 2 - 3, w - 4, h / 2 + 3); c.stroke(); disc(c, w / 2, h / 2, 2, "#C99A3F"); }
// A lacquered leaf on its wire: a player's number in the colors of his team.
function leaf(c, w, h, [no, c1, c2], n) {
  const x = w / 2, y = h - 24, q = hex(c1), dark = q[0] * 0.3 + q[1] * 0.59 + q[2] * 0.11 > 0.6; c.lineWidth = 1.1; c.strokeStyle = "#221C18"; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, y - 12); c.stroke();
  const P = ["M0 -15C10 -15 16 -7 15 2C14 11 7 15 -1 14C-10 13 -16 7 -15 -1C-14 -9 -8 -15 0 -15Z", "M0 -16C6 -11 17 -6 16 4C15 13 6 15 0 14C-7 15 -16 12 -16 3C-16 -6 -6 -11 0 -16Z", "M-3 -15C8 -17 17 -9 16 0C15 7 12 13 3 14C-6 16 -15 10 -16 1C-17 -7 -11 -13 -3 -15Z"][n % 3];
  const g = c.createLinearGradient(x - 12, y - 14, x + 10, y + 14); g.addColorStop(0, mix(c1, "#FFFFFF", 0.16)); g.addColorStop(0.35, c1); g.addColorStop(1, mix(c1, "#000000", 0.22));
  c.save(); c.shadowColor = "rgba(50,26,6,.42)"; c.shadowBlur = 4; c.shadowOffsetX = 4; c.shadowOffsetY = 6; c.translate(x, y); shape(c, P, g); c.restore(); c.save(); c.translate(x, y); shape(c, P, null, "rgba(255,246,226,.55)", 0.8); c.restore();
  put(c, String(no ?? ""), x, y + 6, DIN(17), dark ? "#14181A" : "#FFFFFF", 24, "center");
}
// The glow behind a leaf while his game is on.
function aura(c, w, h) { halo(c, w / 2, h / 2, w / 2, 0.95, "255,112,20"); c.lineWidth = 3; c.strokeStyle = "#FF7A1E"; c.beginPath(); c.arc(w / 2, h / 2, 18.5, 0, 7); c.stroke(); c.lineWidth = 1.2; c.strokeStyle = "#FFF1C4"; c.beginPath(); c.arc(w / 2, h / 2, 18, 0, 7); c.stroke(); }
// The atomic star that turns on the clock's enamel.
function rays(c, w) {
  const m = w / 2, { n, b, s, tw = 0, petal, tip } = TH.star, g = c.createRadialGradient(m, m, 0, m, m, m), q = rgb(mix(TH.en[0], "#FFE2A0", 0.7)), at = (a, R) => (m + Math.sin(a) * R) + " " + (m - Math.cos(a) * R); g.addColorStop(0, "rgba(" + q + ",0)"); g.addColorStop(0.3, "rgba(" + q + ",.17)"); g.addColorStop(1, "rgba(" + q + ",0)");
  let p = ""; for (let i = 0; i < n; i++) { const a = i * 6.28319 / n, R = i % 2 ? m * s : m; p += petal ? "M" + m + " " + m + "Q" + at(a - b, R * 0.6) + " " + at(a, R) + "Q" + at(a + b, R * 0.6) + " " + m + " " + m + "Z" : tw ? "M" + m + " " + m + "Q" + at(a - b, R * 0.5) + " " + at(a + tw - b, R) + "L" + at(a + tw + b, R) + "Q" + at(a + b, R * 0.5) + " " + m + " " + m + "Z" : "M" + m + " " + m + "L" + at(a - b, R) + "L" + at(a + b, R) + "Z"; if (tip) disc(c, m + Math.sin(a) * R * 0.8, m - Math.cos(a) * R * 0.8, 1.5, "rgba(" + q + ",.3)"); }
  c.fillStyle = g; c.fill(new Path2D(p));
}
// Light that moves: a soft pool of one color.
function pool(c, w, h, col, a) { halo(c, w / 2, h / 2, w / 2, a, rgb(col)); }
function stars(c, w, h, seed) { c.seed(seed); for (let i = 0; i < w / 15; i++) { const x = 6 + c.random() * (w - 12), y = 6 + c.random() * (h - 12), R = 1.8 + c.random() * 2; shape(c, "M" + x + " " + (y - R) + "Q" + x + " " + y + " " + (x + R) + " " + y + "Q" + x + " " + y + " " + x + " " + (y + R) + "Q" + x + " " + y + " " + (x - R) + " " + y + "Q" + x + " " + y + " " + x + " " + (y - R) + "Z", "#FFF3CF"); } }
// After the last game: a glass house with the lamps on, and the night's result in the sky.
function halo(c, x, y, r, a, col = "255,196,96") { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(" + col + "," + a + ")"); g.addColorStop(0.4, "rgba(" + col + "," + a * 0.38 + ")"); g.addColorStop(1, "rgba(" + col + ",0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
const HOME = f => { const [x, y, w, h] = f, tiny = w < 200; return { tiny, cx: x + w * (tiny ? 0.5 : 0.78), base: y + h - (tiny ? 20 : 27), s: tiny ? 0.8 : 0.88 }; };
function house(c, x, y, s, D) {
  c.save(); c.translate(x, y); c.scale(s, s); const dim = D.heat < 1 ? 0.35 : 0, R = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
  R(-74, -4, 148, 4, "#B9A98E"); R(-74, -4, 148, 1, "#E6D8BC");
  const g = c.createLinearGradient(0, -48, 0, -4); g.addColorStop(0, mix("#FFE9B0", "#5A3A2C", dim)); g.addColorStop(1, mix("#EE9C46", "#4A2A24", dim)); shape(c, "M-60 -4V-49L-8 -40L20 -44V-4Z", g);
  // Inside: a sputnik lamp, a lounge chair, a cone fireplace.
  const sp = new Path2D(); for (let i = 0; i < 10; i++) { const a = i * 0.6283; sp.moveTo(-38, -30); sp.lineTo(-38 + Math.cos(a) * 7, -30 + Math.sin(a) * 7); } ink(c, 0.6, "#5A3414", sp); for (let i = 0; i < 10; i++) { const a = i * 0.6283; disc(c, -38 + Math.cos(a) * 7, -30 + Math.sin(a) * 7, 1.1, "#FFFBEA"); } shape(c, "M-38 -37V-45", null, "#5A3414", 0.6);
  shape(c, "M-52 -16Q-51 -8 -45 -8.5L-36 -9.5L-35 -8L-45 -6.6Q-53 -6 -54 -15.5Z", "#4A2616"); shape(c, "M-48 -7L-51 -4M-42 -7.5L-40 -4M-31 -8L-27 -8M-29 -8V-4", null, "#4A2616", 0.9);
  shape(c, "M4 -42V-24L-4 -13H12L5.6 -24V-42Z", "#C4471E"); shape(c, "M-3 -12.6H11L9 -7H-1Z", "#2A1712"); halo(c, 4, -11, 12, 0.8, "255,190,80"); shape(c, "M4 -17Q8 -12 5.6 -9H2Q0 -12 4 -17Z", "#FFF0B4"); shape(c, "M4 -7V-4", null, "#2A1712", 1.4);
  if (D.cup) { c.save(); c.translate(-19, -4); c.scale(0.95, 0.95); halo(c, 0, -11, 15, 0.7); shape(c, "M-5 -20h10q0 8 -4 9.4v4.6h3v5h-8v-5h3v-4.6q-4 -1.4 -4 -9.4Z", "#C98A1E", "#6E430E", 0.8); c.restore(); }
  shape(c, "M-60 -4V-48M-40 -4V-45M-20 -4V-41.5M-1 -41V-4M20 -4V-44M-60 -33H20", null, "#3A2116", 1.2);
  // The stone chimney, the walnut wall with a teal door, the open porch.
  R(20, -66, 15, 62, "#8D8074"); c.seed(3); for (let i = 0; i < 10; i++) for (let k = 0; k < 3; k++) R(20.6 + k * 4.9 + (i % 2 ? -0.4 : 0.4), -65.4 + i * 6.2, 4.2, 5.4, mix("#A3958A", ["#6F665F", "#C9A98A", "#7D8A8C"][Math.floor(c.random() * 3)], 0.5)); R(18.6, -67.6, 17.8, 2.4, "#D8CBB4");
  R(35, -46, 25, 42, "#6B3E22"); const v = new Path2D(); for (let i = 1; i < 8; i++) { v.moveTo(35 + i * 3.2, -46); v.lineTo(35 + i * 3.2, -4); } ink(c, 0.5, "rgba(20,8,2,.5)", v); R(41, -28, 11, 24, mix(TH.en[0], "#FFFFFF", 0.12)); disc(c, 49.6, -16, 0.9, "#F2D48A"); halo(c, 56, -30, 13, 0.8); disc(c, 56, -30, 2.3, "#FFF0C0"); R(71, -52, 1.8, 48, "#2A1A12");
  // The butterfly roof.
  shape(c, "M-79 -55L-8 -42L79 -58V-52.5L-8 -36.4L-79 -49.5Z", "#4A2A18"); shape(c, "M-79 -56L-8 -43L79 -59V-56.4L-8 -40.4L-79 -53.4Z", "#F0E2C4"); if (D.snow) shape(c, "M-79 -56Q-44 -53.6 -8 -46Q34 -54 79 -59L-8 -43Z", "#F4F7F8");
  c.restore();
}
function bezel(c, x, y, w, h, r) {
  c.save(); c.shadowColor = "rgba(0,0,0,.65)"; c.shadowBlur = 5; c.shadowOffsetY = 1.5; rr(c, x - 3.4, y - 3.4, w + 6.8, h + 6.8, r + 3.4); c.fillStyle = "#160C06"; c.fill(); c.restore();
  const br = c.createLinearGradient(x, y, x + w * 0.7, y + h); for (const [q, col] of [[0, TH.metal[0]], [0.3, TH.metal[1]], [0.6, TH.metal[2]], [1, TH.metal[3]]]) br.addColorStop(q, col); rr(c, x - 2.6, y - 2.6, w + 5.2, h + 5.2, r + 2.6); c.fillStyle = br; c.fill();
}
function hearth(c, f, d, o) {
  const [x, y, w, h] = f, D = d.fire, { tiny, cx, base, s } = HOME(f), low = y + h, hz = base - 12, snow = D.snow, X = u => x + w * u;
  bezel(c, x, y, w, h, 28); c.save(); rr(c, x, y, w, h, 28); c.clip(); c.lineCap = "round";
  const sky = c.createLinearGradient(0, y, 0, hz); for (const [q, col] of D.cup ? [[0, "#341904"], [0.6, "#6A380B"], [0.86, "#C07C1C"], [1, "#FFD978"]] : D.rain ? [[0, "#1B2228"], [0.5, "#333E46"], [1, "#66727A"]] : D.dawn ? [[0, "#16414C"], [0.45, "#3F6A6C"], [0.75, "#C98A5C"], [1, "#F0B468"]] : [[0, mix(TH.en[2], "#000000", 0.2)], [0.5, mix(TH.en[1], TH.en[2], 0.4)], [0.8, "#5E4048"], [1, "#B4583A"]]) sky.addColorStop(q, col); c.fillStyle = sky; c.fillRect(x, y, w, h);
  // A great poster moon with its rings.
  const mx = cx + (tiny ? 0 : 4), my = base - (tiny ? 40 : 58) * s; for (const [r, k] of [[74, 0.07], [57, 0.1], [41, 0.14]]) if (!D.rain) disc(c, mx, my, r * s, D.dawn || D.cup ? "rgba(255,226,160," + k * 1.5 + ")" : "rgba(244,190,120," + k + ")"); if (D.cup && !tiny) { const q = new Path2D(); for (let i = 0; i < 24; i++) { const a = i * 0.2618, z = i % 2 ? 62 : 96; q.moveTo(mx + Math.cos(a) * 30 * s, my + Math.sin(a) * 30 * s); q.lineTo(mx + Math.cos(a) * z * s, my + Math.sin(a) * z * s); } ink(c, 1.5, "rgba(255,226,140,.5)", q); }
  if (!tiny && !D.rain) disc(c, mx, my, 26 * s, D.dawn ? "#FFE3A6" : "#F2CE8E");
  const hill = (pts, col) => { c.beginPath(); c.moveTo(x, low); c.lineTo(x, hz + pts[0]); for (let i = 1; i < pts.length; i++) { const a = x + w * (i - 1) / (pts.length - 1), b = x + w * i / (pts.length - 1); c.bezierCurveTo((a + b) / 2, hz + pts[i - 1], (a + b) / 2, hz + pts[i], b, hz + pts[i]); } c.lineTo(x + w, low); c.closePath(); c.fillStyle = col; c.fill(); };
  hill([-14, -3, -19, -4, -12], D.dawn ? "#A9604A" : "#5A3440"); hill([-2, -11, 0, -7, 2], D.dawn ? "#5C5650" : "#2B3A44");
  const pine = (a, b, H) => { shape(c, "M" + a + " " + (b - H) + "L" + (a + H * 0.2) + " " + b + "H" + (a - H * 0.2) + "Z", "#0F2C30"); shape(c, "M" + a + " " + (b - H) + "V" + b + "H" + (a - H * 0.2) + "Z", snow ? "#8FB0B4" : "#1D4A4A"); };
  for (const [u, H] of tiny ? [[0.05, 26], [0.95, 30]] : [[0.02, 30], [0.07, 21], [0.53, 24], [0.985, 46]]) pine(X(u), base + 1, H);
  hill([13, 11, 10, 10, 12], snow ? (D.dawn ? "#D9C4B4" : "#8FA5B0") : "#35514A"); halo(c, cx - 10, base - 20 * s, 92 * s, 0.3 * D.heat, "255,178,90"); house(c, cx, base, s, D);
  if (D.rain) { c.seed(11); const q = new Path2D(); for (let i = 0; i < w / 2.2; i++) { const a = x + c.random() * (w + 20), b = y + c.random() * h, z = 6 + c.random() * 8; q.moveTo(a, b); q.lineTo(a - z * 0.32, b + z); } ink(c, 0.8, "rgba(206,224,234,.3)", q); for (const [u, v] of [[0.12, 7], [0.36, 12], [0.62, 9]]) { c.fillStyle = "rgba(190,212,224,.28)"; c.beginPath(); c.ellipse(X(u), base + v, 15 * s, 2.4, 0, 0, 7); c.fill(); } }
  // The light of the glass wall on the ground.
  c.save(); const l = c.createLinearGradient(0, base, 0, low + 4); l.addColorStop(0, "rgba(255,206,120," + 0.85 * Math.min(1, D.heat) + ")"); l.addColorStop(1, "rgba(255,180,90,0)"); shape(c, "M" + (cx - 60 * s) + " " + base + "H" + (cx + 20 * s) + "L" + (cx + 30 * s) + " " + low + "H" + (cx - 88 * s) + "Z", l); c.restore();
  // What the night brought.
  const L = x + 16, R = X(0.53), W = R - L, name = (n, pts, b, col) => { put(c, n, L, b, FUT(14, 600), CREAM, W - 40); put(c, pts, R, b + 1, DIN(21), col, 44, "right"); };
  if (tiny) { const m = x + w / 2; put(c, D.word, m, y + 21, FUT(13.5, 700), GLOW, 90, "center"); put(c, D.a, m - 8, y + 42, DIN(24), pale(d.colorA), 46, "right"); put(c, "–", m, y + 40, FUT(13, 600), CREAM, 12, "center"); put(c, D.b, m + 8, y + 42, DIN(24), pale(d.colorB), 46); put(c, D.line, m, y + 60, FUT(13.5, 700), "#FFFFFF", 110, "center"); }
  else { const g = o.gap; put(c, D.word, L, y + 25, FUT(14, 700), GLOW, 120); name(d.me, D.a, y + 25 + g, pale(d.colorA)); name(d.opp, D.b, y + 25 + g * 2, pale(d.colorB)); let b = y + 25 + g * 3; if (o.more && D.best) { put(c, D.best, L, b, FUT(13, 500), TAN, W); b += g; } put(c, D.line, L, b, FUT(15, 700), "#FFFFFF", W * (D.cup || D.rain ? 1 : 0.44)); if (d.a !== D.a || d.b !== D.b) put(c, "week " + d.a + " – " + d.b, R, b, DIN(15), TAN, W * 0.5, "right"); }
  c.restore();
}
// The clock under the Keep, in the place of the river at night: the next puck drop. The live time is a Text over it.
function nextClock(c, f, d) { face(c, f); put(c, "next puck drop " + d.next, f[0] + f[2] / 2, f[1] + 35, FUT(15, 700), GLOW, 230, "center"); }
const COZY = { small: {}, medium: { gap: 20 }, large: { gap: 22, more: 1 }, tall: { gap: 26, more: 1 } };
function nightCard(c, x, y, w, h, d) {
  card(c, x, y, w, h); put(c, d.title, x + 12, y + 20, FUT(14, 700), CREAM, w * 0.45);
  if (d.nights.length) { if (d.nights.some(n => n.pa + n.pb > 0)) put(c, d.note, x + w - 12, y + 19.5, FUT(11.5, 500), TAN, w * 0.46, "right"); pegs(c, x + 10, y + 28, w - 20, h - 34, d); }
}
function playCard(c, x, y, w, h, d, n) {
  card(c, x, y, w, h); put(c, d.list, x + 12, y + 20, FUT(14, 700), CREAM, w * 0.5); if (d.week) put(c, d.week, x + w - 12, y + 20, FUT(13, 500), TAN, 120, "right");
  if (d.plays.length) rows(c, x + 12, y + 26, w - 24, (h - 28) / n, paint(d).slice(0, n)); else {
    const pitch = (h - 28) / n, lines = new Path2D(); for (let i = 0; i < n; i++) { lines.moveTo(x + 12, y + 26 + pitch * i); lines.lineTo(x + w - 12, y + 26 + pitch * i); }
    c.strokeStyle = "rgba(207,224,216,.17)"; c.lineWidth = 0.6; c.stroke(lines); put(c, d.none, x + 12, y + 26 + pitch / 2 + 4.8, FUT(14, 500), TAN, w - 24);
  }
}
function medium(c, w, h, d) {
  walnut(c, w, h); if (d.fire) hearth(c, FACES.medium, d, COZY.medium); else if (d.drop) before(c, FACES.medium, d, MID); else rink(c, 13, 13, w - 26, h - 26, d, LONG);
}
function large(c, w, h, d) {
  walnut(c, w, h); if (d.fire) hearth(c, FACES.large, d, COZY.large); else if (d.drop) before(c, FACES.large, d, TOP); else rink(c, 14, 14, w - 28, 158, d, WIDE);
  if (!d.drop && !d.fire) for (const [x, t] of [[24, 0.6], [w / 2, 2.2], [w - 24, 1.3]]) screw(c, x, 183.5, t);
  if (d.plays.length) playCard(c, 12, 191, w - 24, h - 201, d, 4); else nightCard(c, 12, 191, w - 24, h - 201, d);
}
const LOWER = [14, 214, 314, 122];
function tall(c, w, h, d) {
  walnut(c, w, h); if (d.fire) hearth(c, FACES.tall, d, COZY.tall); else if (d.drop) before(c, FACES.tall, d, HIGH); else rink(c, 14, 14, w - 28, 186, d, DEEP);
  if (!d.plays.length) return nightCard(c, 12, 212, w - 24, h - 224, d);
  if (d.next) nextClock(c, LOWER, d); else if (d.pond) wall(c, 14, 214, w - 28, 122, d); else nightCard(c, 12, 212, w - 24, 126, d); playCard(c, 12, 348, w - 24, h - 360, d, 5);
}
const pitchOf = n => Math.min(46, 306 / Math.max(1, n));
function broad(c, w, h, d) {
  const q = w / 2; walnut(c, w, h); if (d.fire) hearth(c, [12, 12, q - 20, 166], d, COZY.large); else if (d.drop) before(c, [12, 12, q - 20, 166], d, TOP); else rink(c, 14, 14, q - 24, 158, d, WIDE);
  if (!d.drop && !d.fire) for (const [x, t] of [[24, 0.6], [q / 2, 2.2], [q - 14, 1.3]]) screw(c, x, 183.5, t);
  nightCard(c, 12, 191, q - 20, h - 203, d); playCard(c, q + 8, 12, q - 20, h - 24, d, 306 / pitchOf(d.plays.length));
}
// Small: my name over my score at the left, theirs under their score at the right, and the game below.
function small(c, w, h, d) {
  if (d.fire) { walnut(c, w, h); hearth(c, FACES.small, d, COZY.small); return; }
  if (d.drop) {
    const X = w / 2; walnut(c, w, h); face(c, FACES.small); lights(c, FACES.small, d);
    put(c, TH.duel ? "rivalry week" : "puck drop", X, 51, FUT(14, 700), GLOW, 100, "center"); tug(c, 37, 105, 88, d); put(c, d.puck + (d.sub && " " + d.sub), X, 130, FUT(17, 700), "#FFFFFF", 98, "center"); return;
  }
  walnut(c, w, h); const x = 11, y = 11, W = w - 22, H = h - 22, mid = x + W / 2, r = 25, ly = y + H - 31, t = Math.max(0, Math.min(1, d.win / 100));
  sheet(c, x, y, W, H, 27, () => { wash(c, x, y, W, H, d);
    c.lineWidth = 2.4; c.strokeStyle = "rgba(194,59,53,.6)"; c.beginPath(); c.moveTo(mid, ly - r - 5); c.lineTo(mid, y + H); c.stroke();
    c.lineWidth = 1.3; c.strokeStyle = "rgba(47,99,166,.5)"; c.beginPath(); c.arc(mid, ly, r + 4, 0, 7); c.stroke();
  });
  goal(c, x + 14, ly, 1, 0.92, d.puck === "Lost"); goal(c, x + W - 14, ly, -1, 0.92, d.puck === "Won");
  const dim = (color, on) => (on ? color : mix(color, "#5C6A72", 0.12));
  put(c, d.me, x + 13, y + 20, FUT(14, 600), INK, W - 26); put(c, d.a, x + 13, y + 53, DIN(38), dim(d.colorA, d.ahead >= 0), W / 2 - 17);
  if (d.opp) { put(c, d.b, x + W - 13, y + 53, DIN(38), dim(d.colorB, d.ahead <= 0), W / 2 - 17, "right"); put(c, d.opp, x + W - 13, y + 69, FUT(14, 600), INK, W - 26, "right"); }
  const [px, py] = groove(c, x + 30, ly, x + W - 30, ly, t, d, 7); puck(c, px, py, r, d, 17, 13);
}
function front(c, frame, d) { if (d.drop) arc(c, FACES[frame], d); }
function places(frame, d) {
  if (d.drop) {
    const tall = frame === "tall"; if (tall) return rowsAt(frame, d, [{ name: "drop", index: 0, x: 40, y: 52, w: 262, h: 62 }, { name: "refresh", index: 0, x: 24, y: 54, w: 294, h: 80 }, { name: "app", index: 0, x: 24, y: 138, w: 294, h: 58 }, { name: "app", index: 1, x: 18, y: 216, w: 306, h: 118 }]);
    const big = frame !== "medium", out = [frame === "small" ? { name: "drop", index: 0, x: 27, y: 55, w: 108, h: 38 } : big ? { name: "drop", index: 0, x: 40, y: 49, w: 262, h: 50 } : { name: "drop", index: 0, x: 104, y: 48, w: 134, h: 40 }];
    if (frame === "small") return [...out, { name: "refresh", index: 0, x: 24, y: 98, w: 114, h: 46 }];
    out.push({ name: "refresh", index: 0, x: 24, y: big ? 52 : 50, w: 294, h: big ? 66 : 48 }, { name: "app", index: 0, x: 24, y: big ? 122 : 102, w: 294, h: big ? 50 : 44 });
    if (frame !== "medium") rowsAt(frame, d, out); return out;
  }
  if (frame === "small") return [{ name: "refresh", index: 0, x: 18, y: 18, w: 126, h: 126 }];
  if (frame === "tall") return rowsAt(frame, d, [...(d.next ? [{ name: "drop", index: 0, x: 40, y: 254, w: 262, h: 64 }] : []), { name: "app", index: 0, x: 18, y: 18, w: 306, h: 98 }, { name: "refresh", index: 0, x: 18, y: 118, w: 306, h: 80 }, { name: "app", index: 1, x: 18, y: 216, w: 306, h: 118 }]);
  const top = 18, lane = frame === "medium" ? 92 : 100, low = frame === "medium" ? 52 : 74, w = 306;
  const out = [{ name: "app", index: 0, x: 18, y: top, w, h: lane - top - 2 }, { name: "refresh", index: 0, x: 18, y: lane, w, h: low }];
  return rowsAt(frame, d, out);
}
function rowsAt(frame, d, out) {
  const n = frame === "large" ? 4 : frame === "tall" ? 5 : 0, y0 = frame === "large" ? 217 : 374, pitch = frame === "large" ? 32.25 : 33.2;
  for (let i = 0; i < Math.min(n, d.plays.length); i++) out.push({ name: "play", index: i, x: 18, y: y0 + pitch * i, w: 306, h: pitch });
  return out;
}

;return { GROUND, small, medium, large, tall, front, places, broad, arc, FACES, HOME, edge, rays, aura, arm, leaf, pool, stars, pale, use };
  })();
  // The nearest frame, centered in this size. On a wider device a few points of ground show at its sides.
  const fit = (w, h) => {
    const [name, W, H] = w > 1.5 * h ? ["medium", 342, 162] : h > 1.3 * w ? ["tall", 342, 554] : w < 250 ? ["small", 162, 162] : ["large", 342, 358];
    const k = Math.min(w / W, h / H);
    return { name, W, H, k, left: (w - W * k) / 2, top: (h - H * k) / 2 };
  };
  return {
    ...art, fit,
    picture(c, w, h, d) {
      const { name, W, H, k, left, top } = fit(w, h);
      c.fillStyle = art.GROUND;
      c.fillRect(0, 0, w, h);
      c.transform(k, 0, 0, k, left, top);
      art[name](c, W, H, d);
    },
    front(c, w, h, d) {
      const { name, k, left, top } = fit(w, h);
      c.transform(k, 0, 0, k, left, top);
      art.front(c, name, d);
    },
    places(ctx, d) {
      const { name, k, left, top } = fit(ctx.width, ctx.height);
      return art.places(name, d).map(({ x, y, w, h, ...rest }) => ({ ...rest, offset: { x: left + x * k, y: top + y * k }, width: w * k, height: h * k }));
    },
  };
})();

const { picture, front, places, GROUND, broad, arc } = PAINT;
// Fantasy hockey matchup as a tabletop rink: the puck carries the win prob and slides toward the other net.
// Data: the league app's own public files. Same math as the app (index.html: compute, startP, oppAdj, dayProj, lineupProj, sdRem, winF).
const SITE = "https://nolanderson5.github.io/River-Frogs/";
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const settingsOf = ctx => ({ ...Object.fromEntries(Object.entries(widget.settings).map(([key, s]) => [key, s.default])), ...ctx.settings });
// Each team's own color in the app, in its shade for a light ground.
const COLORS = [[/frog/i, "#A8481A"], [/seal/i, "#0B6B70"], [/yeti/i, "#3A6488"], [/miracle/i, "#2451B8"], [/imperial/i, "#6B3FA8"], [/puck/i, "#4A5A70"], [/whoop/i, "#A02C82"], [/star/i, "#4B48B5"], [/chomp/i, "#566400"], [/aero/i, "#00698C"], [/ldj/i, "#7D5138"], [/bucket/i, "#86406A"]];
const colorOf = name => (COLORS.find(c => c[0].test(name)) ?? [0, "#4A5A66"])[1];
const DAY = 86400000, HOUR = 3600000;
const mondayOf = day => day - (partsOf(day).weekday + 6) % 7;
const nightOf = (t, zone) => dayOf(Date.parse(t) - 6 * HOUR, zone);   // a game that ends after midnight belongs to the night before

const get = async (file, now) => {
  const r = await fetch(SITE + file + "?" + Math.floor(now / 60000));
  if (!r.ok) throw new Error("HTTP " + r.status + " for " + file + ": " + (await r.text()).slice(0, 200));
  return r.json();
};

const SK = { G: 4, A: 2, PIM: 0.5, PPP: 1, SHP: 2, HAT: 3, SOG: 0.5, HIT: 0.25, BLK: 0.5 }, GO = { W: 3, GA: -1.5, SV: 0.3, SO: 3, OTL: 1 };
const OUT = /^(out|injured reserve|ir|long-term ir|ltir|suspension|suspended|injury_reserve)$/i;
const clamp = (x, low, high) => Math.max(low, Math.min(high, x)), slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const offense = s => (s.g || 0) * SK.G + (s.a || 0) * SK.A + (s.ppp || 0) * SK.PPP + (s.sog || 0) * SK.SOG;

// Points a game for each player, as the app's compute() works them out: p.proj, and p.sp = a goalie's share of his team's games.
function rate(all, d, lines) {
  const games = {}, line = {}, bar = {}, year = +(d.season?.w1 ?? "").slice(0, 4), last = year - 1 + "-" + String(year).slice(2);
  for (const p of all) {
    const w = p.pos === "G" ? GO : SK, played = p.pos === "G" ? Math.max(p.gp, p.s.GP || 0) : p.gp;
    p.ppg = played ? Object.keys(w).reduce((a, k) => a + (p.s[k] || 0) * w[k], 0) / played : 0;
    games[p.t] = Math.max(games[p.t] || 0, p.pos === "G" ? p.s.GP || p.gp : p.gp);
  }
  for (const x of Object.values(lines)) for (const kind of [x.f, x.d]) (kind ?? []).forEach((names, i) => names.forEach(n => { line[slug(n)] = i; }));
  // What the waiver wire gives at each position.
  for (const [pos, place, least] of [["F", 120, 8], ["D", 66, 8], ["G", 30, 6]]) { const r = all.filter(p => p.pos === pos && p.gp >= least).map(p => p.ppg).sort((a, b) => b - a); bar[pos] = r.length ? r[Math.min(place, r.length) - 1] : 0; }
  for (const p of all) {
    const s = p.s, base = bar[p.pos];
    p.sp = p.pos === "G" ? Math.min(1, p.gp / Math.max(1, games[p.t] || p.gp)) : 1;
    if (p.pos === "G") { const n = s.GP || p.gp || 0; p.proj = (p.ppg * n + base * 30) / (n + 30); }
    else {
      const norm = p.pos === "D" ? 0.05 : 0.11, xg = p.adv?.ixg, off = p.gp ? offense({ g: s.G, a: s.A, ppp: s.PPP, sog: s.SOG }) / p.gp : 0, rec = p.rec;
      let x = p.gp ? p.ppg - clamp((s.G - (xg != null ? 0.5 * s.G + 0.5 * xg : 0.6 * s.G + 0.4 * s.SOG * norm)) * SK.G / p.gp, -0.4, 0.4) : 0;
      if (rec?.gp >= 4) x = 0.8 * x + 0.2 * Math.max(0, p.ppg + offense(rec) / rec.gp - off);
      x = (x * p.gp + base * 6) / (p.gp + 6);
      const was = p.car?.find(c => c[0] === last);
      if (was?.[2] >= 20) x = (x * (p.gp + 6) + (offense({ g: was[3], a: was[4], ppp: was[6], sog: was[7] }) / was[2] + p.ppg - off) * 20) / (p.gp + 26);
      if (rec?.toi && rec.gp >= 3 && p.toi) x *= 1 + 0.5 * clamp((rec.toi - p.toi) / p.toi, -0.25, 0.25);
      const units = lines[p.t], i = line[p.id], first = units?.pp1?.length ? units.pp1.some(n => slug(n) === p.id) || (!(units.pp2 ?? []).some(n => slug(n) === p.id) && i == null && p.pp?.pct >= 60) : p.pp?.u === "PP1";
      p.proj = x * (first || i === 0 ? 1.03 : i >= 2 ? 0.94 : 1);
    }
    const espn = p.espn?.pj ?? (p.gp >= 10 ? Math.min(p.proj, base) : null);   // ESPN's own projection is a second opinion
    if (espn != null) { const share = p.espn?.pj && p.gp >= 15 && Math.abs(p.espn.pj - p.ppg) > 1.2 ? 0.25 : 0.45; p.proj = (1 - share) * p.proj + share * espn; }
  }
}

// Points still to come: for each team and day, [start of the game, points of those who would play].
function project(d, pulse, lineup, today) {
  // The pulse bot has newer rosters, injuries, goalies and play-or-sit calls than the morning file.
  const L = d.league, late = pulse?.roster?.owner && Date.parse(pulse.roster.ts) > Date.parse(d.league_ts || 0) ? pulse.roster : null, all = d.players, byId = Object.fromEntries(all.map(p => [p.id, p]));
  if (late) {
    const ir = new Set(late.ir ?? []), had = L.inj ?? {}, kept = Object.entries(L.owner).filter(([id]) => !byId[id]?.eid);
    L.owner = { ...Object.fromEntries(kept), ...late.owner }; L.inj = {};
    for (const id of new Set([...Object.keys(had), ...ir])) L.inj[id] = { ...had[id], ir: ir.has(id) };
  }
  const hurtList = Object.keys(pulse?.injuries ?? {}).length ? pulse.injuries : d.injuries, calls = {}, nets = {};
  for (const g of [d.gtd, pulse?.gtd, pulse?.gtd?.next]) if (g?.date) calls[g.date] = { ...calls[g.date], ...g.players };
  for (const g of [pulse?.goalies, pulse?.goalies?.next]) if (g?.date) { nets[g.date] = {}; for (const x of g.games ?? []) { if (x.ag?.id) nets[g.date][x.a] = x.ag; if (x.hg?.id) nets[g.date][x.h] = x.hg; } }
  rate(all, d, { ...d.lines, ...lineup?.lines });
  const days = (d.season?.days ?? []).map(x => ({ ...x, n: dayOf(x.d), foe: Object.fromEntries(x.g.flatMap(([a, h]) => [[a, h], [h, a]])) })), dayN = new Map(days.map(x => [x.n, x])), mon = mondayOf(today);
  // The chance that a goalie starts: Daily Faceoff where it lists his team, else his share. Last night's starter rarely goes again the next day.
  const starts = (p, x) => {
    const z = nets[x.d]?.[p.t], sp = p.sp;
    if (z) { const odds = z.st === "confirmed" ? 0.98 : /^(likely|expected)$/.test(z.st) ? 0.85 : Math.round(clamp(byId[z.id]?.sp || 0.55, 0.4, 0.8) * 100) / 100; return z.id === p.id ? (z.st === "confirmed" ? 1 : odds) : z.st === "confirmed" ? 0 : Math.min(1 - odds, sp); }
    const eve = dayN.get(x.n - 1);
    if (x.n - 1 >= today && eve?.foe[p.t] && sp >= 0.15) { const q = starts(p, eve); return q * 0.3 * sp + (1 - q) * (1 - (1 - sp) * 0.3); }
    return sp;
  };
  const worth = (p, x) => p.proj * (p.pos === "G" ? starts(p, x) : 1 + 0.5 * (d.oppf?.[x.foe[p.t]] ?? 0));
  const players = all.map(p => ({ ...p, team: L.owner[p.id] })).filter(p => p.team && !L.inj?.[p.id]?.ir);
  for (const p of players) {
    const mine = L.inj?.[p.id], other = hurtList?.[p.id], st = mine?.st ?? (other ? other.st || "out" : "");
    const recent = days.filter(x => x.n >= today - 14 && x.n < today && x.foe[p.t]).length;
    p.hurt = st ? OUT.test(st) : !!p.stub || (p.pos !== "G" && !p.rec && p.gp >= 5 && recent >= 4);
    p.back = other?.ret ? dayOf(other.ret) : Infinity;
  }
  const teams = {}, guys = {};
  for (const x of days) {
    if (x.n < mon || x.n > mon + 6) continue;
    const start = {};
    for (const g of x.g) for (const t of g) start[t] = Date.parse(x.tm?.[g[0] + "@" + g[1]] ?? x.t0);
    for (const team of new Set(Object.values(L.owner))) {
      const on = players.filter(p => p.team === team && start[p.t] && !(p.hurt && x.n < p.back) && calls[x.d]?.[p.id]?.play !== "out").map(p => ({ n: p.n, eid: p.eid, no: p.no, pos: p.pos, t: p.t, value: worth(p, x) })).sort((a, b) => b.value - a.value);
      const F = on.filter(p => p.pos === "F"), D = on.filter(p => p.pos === "D"), G = on.filter(p => p.pos === "G");
      const util = [...F.slice(9), ...D.slice(5)].sort((a, b) => b.value - a.value).slice(0, 1), at = {};
      const lineup = [...F.slice(0, 9), ...D.slice(0, 5), ...util, ...G.slice(0, 2)];
      if (x.n >= today && x.n <= today + 1) (guys[x.n] ??= {})[team.trim()] = lineup.sort((a, b) => b.value - a.value).slice(0, 9).map(p => [p.n, p.eid ?? 0, (x.g.some(g => g[1] === p.t) ? "vs " : "@ ") + x.foe[p.t], start[p.t], Math.round(p.value * 10) / 10, p.no ?? 0, p.t, p.pos === "G" ? 1 : 0]);
      for (const p of lineup) at[start[p.t]] = (at[start[p.t]] || 0) + p.value;
      (teams[team.trim()] ??= []).push(...Object.entries(at).map(([s, v]) => [+s, Math.round(v * 100) / 100]));
    }
  }
  // How far weekly scores swing in this league.
  const by = {}; for (const [, h, hs, a, as] of L.results ?? []) { (by[h] ??= []).push(+hs); (by[a] ??= []).push(+as); }
  let ss = 0, n = 0, sum = 0, t = 0;
  for (const v of Object.values(by)) { if (v.length < 2) continue; const m = v.reduce((x, y) => x + y, 0) / v.length; t++; n += v.length; for (const x of v) { sum += x; ss += (x - m) ** 2; } }
  const swing = n - t >= 24 ? Math.sqrt(ss / (n - t)) / Math.sqrt(sum / n) : 2.4;
  // For each day from yesterday on: its first puck drop and its last one.
  const drops = days.filter(x => x.n >= today - 1 && x.n <= today + 8 && x.g.length).map(x => { const at = x.g.map(g => Date.parse(x.tm?.[g[0] + "@" + g[1]] ?? x.t0)).filter(Boolean); return [Math.min(...at), Math.max(...at)]; }).filter(x => isFinite(x[0]));
  return { v: 3, rec: Object.fromEntries(Object.entries(L.teams ?? {}).map(([t, x]) => [t.trim(), [x.w, x.l, x.t]])), guys, drops, mon, cur: +L.cur, teams, swing: Math.max(1.6, Math.min(3.4, swing || 2.4)), pairs: L.matchups.map(p => p.map(x => x.trim())), scores: tidy(L.scores) };
}
const tidy = o => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k.trim(), Math.round(+v * 100) / 100]));

// All that the pictures show, for the team in Edit Widget.
function view(ctx) {
  const { week, proj, at } = ctx.state, key = x => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""), want = key(settingsOf(ctx).team);
  if (!week || !proj) return { wait: "Waiting for scores" };
  const names = week.pairs.flat(), me = names.find(n => key(n) === want) ?? (want.length > 2 ? names.find(n => key(n).includes(want)) : undefined);
  if (!me) return { wait: names.length ? "Team not found" : "No matchup this week" };
  const opp = week.pairs.find(p => p.includes(me)).find(n => n !== me), a = week.scores[me] ?? 0, b = week.scores[opp] ?? 0;
  const part = ([start, v]) => v * Math.max(0, Math.min(1, 1 - (at - start) / HOUR / 2.7)), left = n => (proj.teams[n] ?? []).reduce((sum, g) => sum + part(g), 0);
  const byDay = (n, day) => (proj.teams[n] ?? []).reduce((sum, g) => sum + (nightOf(new Date(g[0]).toISOString(), ctx.timeZone) === day ? part(g) : 0), 0);
  const pa = left(me), pb = left(opp), over = pa + pb < 0.05 && a + b > 0;
  const win = Math.max(1, Math.min(99, Math.round(100 / (1 + Math.exp(-1.7 * (a + pa - b - pb) / Math.max(3, proj.swing * Math.sqrt(pa + pb)))))));
  return { byDay, me, opp, a, b, win, over, cur: week.cur, paceA: Math.round(a + pa), paceB: Math.round(b + pb), nights: week.nights, mon: week.mon,
    verdict: over ? (a > b ? "Week won" : a < b ? "Week lost" : "Week tied") : win + "% to win", brief: over ? (a > b ? "Won" : a < b ? "Lost" : "Tied") : "Win " + win + "%", share: over ? (a > b ? 1 : a < b ? 0 : 0.5) : win / 100,
    plays: week.plays.filter(p => p[0] === me || p[0] === opp).slice(0, 8) };
}
const say = n => (Math.round(n * 10) / 10).toFixed(1);
const brief = (name, max) => { const n = name.replace(/^the /i, ""); return n.length <= max ? n : n.split(" ")[0].slice(0, max); };

// The day's first puck drop, or 0 while that day's games are on.
const NIGHT = 3 * HOUR;
const nextDrop = ctx => { const all = ctx.state.proj?.drops ?? []; return all.some(([a, b]) => ctx.now >= a && ctx.now < b + NIGHT) ? 0 : all.find(([a]) => a > ctx.now)?.[0] ?? 0; };
// From the end of the last game of this matchup until 6 in the morning the fire is on. After a won week it stays until the next puck drop.
const clock = (ctx, ms) => { const p = {}; for (const { type, value } of formatOf("en-US", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: ctx.timeZone }).formatToParts(ms)) p[type] = +value; return p.hour + p.minute / 60; };
const fireside = ctx => {
  const H = ctx.state.hearth, { me } = view(ctx), opp = H?.pairs.find(p => p.includes(me))?.find(n => n !== me); if (!opp) return null;
  const last = Math.max(...[me, opp].map(n => H.games[n]?.[0] ?? 0)) || H.end, end = last + NIGHT, h = clock(ctx, ctx.now), next = (ctx.state.proj?.drops ?? []).find(([a]) => a > end)?.[0] ?? Infinity;
  const sun = H.day - mondayOf(H.day) === 6, won = sun && H.now[me] > H.now[opp], lost = sun && H.now[me] < H.now[opp], a = H.now[me] - (H.was[me] ?? 0), b = H.now[opp] - (H.was[opp] ?? 0);
  return last ? { H, me, opp, won, lost, a, b, end, on: (a || b) && ctx.now >= end && ctx.now < next && (won || (ctx.now < end + 14 * HOUR && (h < 6 || h >= 17))) } : null;
};
// The 2 colors of each NHL team, from the app.
const TC={ANA:['#F47A38','#B09862'],BOS:['#FFB81C','#111111'],BUF:['#003087','#FFB81C'],CAR:['#CE1126','#111111'],CBJ:['#002654','#CE1126'],CGY:['#D2001C','#FAAF19'],CHI:['#CF0A2C','#111111'],COL:['#6F263D','#236192'],DAL:['#006847','#8F8F8C'],DET:['#CE1126','#7a0b18'],EDM:['#041E42','#FF4C00'],FLA:['#041E42','#C8102E'],LAK:['#111111','#A2AAAD'],MIN:['#154734','#A6192E'],MTL:['#AF1E2D','#192168'],NJD:['#CE1126','#111111'],NSH:['#FFB81C','#041E42'],NYI:['#00539B','#F47D30'],NYR:['#0038A8','#CE1126'],OTT:['#C52032','#111111'],PHI:['#F74902','#111111'],PIT:['#111111','#FCB514'],SEA:['#001628','#68A2B9'],SJS:['#006D75','#111111'],STL:['#002F87','#FCB514'],TBL:['#002868','#5a7fb8'],TOR:['#00205B','#4a6aa5'],UTA:['#6CACE4','#111111'],VAN:['#00205B','#00843D'],VGK:['#B4975A','#333F42'],WPG:['#041E42','#004C97'],WSH:['#041E42','#C8102E']};
// My players as the leaves of the mobile, and the light on the wall behind it.
function scene(ctx, list) {
  const hour = Math.floor(clock(ctx, ctx.state.at)), goalie = list.find(g => g[7]), rest = list.filter(g => g !== goalie).slice(0, goalie ? 6 : 7);
  return { k: hour < 7 || hour >= 17 ? "eve" : "day", leaves: (goalie ? [goalie, ...rest] : rest).map(g => [g[5], ...(TC[g[6]] ?? ["#4A5A66", "#1D2B33"]), g[3]]) };
}
// My players on the day of the next puck drop or of the games that are on: the list of the tallest and the widest size.
function onIce(ctx, d) {
  const p = ctx.state.proj, slot = (p.drops ?? []).find(([a, b]) => ctx.now < b + NIGHT); if (!slot) return null;
  const n = dayOf(slot[0], ctx.timeZone), list = p.guys?.[n]?.[d.me] ?? []; if (!list.length) return null;
  const at = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }), today = n === dayOf(ctx.now, ctx.timeZone);
  return { raw: list, list: today ? "Playing today" : "Playing " + sayDay(n, ctx.locale, { weekday: "long" }), week: d.week.startsWith("Week") ? "projected" : d.week,
    plays: list.map(([name, , foe, start, points, no, t]) => ({ mine: true, name, day: foe, where: foe + " " + at.format(start), points: say(points), no, c: TC[t]?.[0] })), ids: list.map(g => g[1]) };
}
// Where a time stands on a 12 hour dial, in radians from the top.
const turnOf = (ctx, ms) => (clock(ctx, ms) % 12) / 12 * 2 * Math.PI;
const left = ctx => ({ timerInterval: [ctx.now, nextDrop(ctx)], countsDown: true });
// The next puck drop for the Lock Screen: none while the fire is on, so that no countdown runs at bedtime.
const wakeAt = ctx => { const f = fireside(ctx); return f?.on && (!f.won || view(ctx).over) ? 0 : nextDrop(ctx); };
// Lock Screen: iOS takes all color away, so the clock and the rink are there as line and shade alone.
// A long team name gives its longest word.
const tag = name => { const w = name.length <= 10 ? name : name.split(" ").sort((a, b) => b.length - a.length)[0]; return w[0].toUpperCase() + w.slice(1, 11); };
const one = (s, font, weight, o = {}) => Text(s, { font, weight, design: "rounded", lineLimit: 1, monospacedDigit: true, ...o });
const INK = "#FFFFFF", SOFT = 0.7, FAINT = 0.3;
// The win prob as a line of ice, 148 wide: bright up to the puck, faint after it, with a little air on each side of the puck.
const iceLine = v => { const W = 148, R = 5, x = Math.max(R, Math.min(W - R, v.share * W)), bar = (from, to, o) => Capsule({ fill: INK, width: Math.max(0.5, to - from), height: 4, hidden: to - from < 2, offset: { x: from, y: 3 }, ...o });
  return ZStack({ align: "topLeading", frameAlign: "topLeading", width: W, height: 10, label: v.verdict }, bar(0, x - R - 3), bar(x + R + 3, W, { opacity: FAINT }), Circle({ fill: INK, width: 2 * R, height: 2 * R, offset: { x: x - R, y: 0 }, accentable: true })); };
const LOCK = {
  // The same line bent to a ring, with the puck at its end and the win prob inside.
  circular(ctx) {
    const v = view(ctx); if (v.wait) return Icon("hockey", { font: 28, label: "Hockey matchup" });
    const full = v.share >= 0.97, sweep = 360 * Math.max(0.03, Math.min(0.97, v.share)), end = (sweep - 90) * Math.PI / 180, air = 18, r = 0.418, arc = (from, to, o) => Path({ d: [["A", 0.5, 0.5, r, from, to]], stroke: INK, lineWidth: 4, lineCap: "round", width: 58, height: 58, ...o });
    return ZStack({ width: 58, height: 58, align: "topLeading", label: v.over ? v.verdict : "Win prob " + v.win + "%" },
      full ? arc(-90, 269.9) : sweep > 2 * air + 4 ? arc(-90, sweep - 90 - air) : null, full || 360 - sweep < 2 * air + 4 ? null : arc(sweep - 90 + air, 270 - air, { opacity: FAINT }),
      Circle({ fill: INK, width: 9, height: 9, offset: { x: 24.5 + Math.cos(end) * r * 58, y: 24.5 + Math.sin(end) * r * 58 }, hidden: full }),
      VStack({ spacing: -1, width: 58, height: 58 }, one(v.over ? v.brief : v.win + "%", v.over ? 14 : 17, "semibold", { minScale: 0.6, width: 40, textAlign: "center" }), v.over ? null : one("win", 11, "medium", { opacity: SOFT })));
  },
  rectangular(ctx) {
    const v = view(ctx), W = 148; if (v.wait) return VStack({ align: "leading", spacing: 2, ...LEFT }, one("Hockey matchup", 15, "semibold"), one(v.wait, 13, "regular", { opacity: SOFT }));
    const drop = wakeAt(ctx), note = (s, o) => one(s, 12, "medium", { opacity: SOFT, ...o }), rows = (...x) => VStack({ align: "leading", spacing: 2, ...LEFT }, ...x);
    // Before the games: the countdown.
    if (drop) return rows(
      HStack({ spacing: 4, width: W, height: 14 }, note("Puck drop", LEFT), note(v.over ? v.verdict : v.win + "% win")),
      Text(left(ctx), { font: 28, weight: "semibold", design: "rounded", monospacedDigit: true, lineLimit: 1, minScale: 0.7, width: W, height: 29, frameAlign: "leading", textAlign: "leading" }), iceLine(v));
    // During and after them: the 2 scores, each over its team.
    return rows(
      HStack({ spacing: 6, width: W, height: 29 }, one(say(v.a), 25, "semibold", { ...LEFT, minScale: 0.7 }), one(say(v.b), 25, "semibold", { maxWidth: "infinity", frameAlign: "trailing", minScale: 0.7, opacity: SOFT })), iceLine(v),
      HStack({ spacing: 4, width: W, height: 14 }, note(tag(v.me), { ...LEFT, minScale: 0.8 }), one(v.over ? v.brief : v.win + "%", 12, "semibold", { fixedSize: true }), note(tag(v.opp), { maxWidth: "infinity", frameAlign: "trailing", minScale: 0.8 })));
  },
  inline(ctx) {
    const v = view(ctx); if (v.wait) return Text("Hockey: no scores yet", { lineLimit: 1 });
    return wakeAt(ctx) ? Text("Puck drop " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(wakeAt(ctx)), { lineLimit: 1 }) : Text(say(v.a) + "–" + say(v.b) + " " + v.brief, { lineLimit: 1 });
  },
};
// The same facts, in words and in the shape that the art takes.
function facts(ctx) {
  const v = view(ctx), base = { largeText: ctx.largeText, title: "Points by night", note: "Pale is still to come", list: "Biggest plays", none: "No games played yet" };
  if (v.wait) return { ...base, me: v.wait, opp: "", a: "—", b: "—", win: 50, puck: "—", sub: "", paceA: "", paceB: "", ahead: 0, colorA: colorOf(settingsOf(ctx).team), colorB: "#4A5A66", week: "", nights: [], plays: [], ids: [] };
  const at = i => v.nights.filter(n => n[0] <= v.mon + i).pop()?.[1] ?? {}, got = (n, i) => Math.max(0, (at(i)[n] ?? 0) - (i ? at(i - 1)[n] ?? 0 : 0)), day = n => sayDay(n, ctx.locale, { weekday: "short" }), one = n => Math.round(n * 10) / 10;
  const stale = ctx.now - ctx.state.at > 45 * 60000;
  return { ...base, me: v.me, opp: v.opp, a: say(v.a), b: say(v.b), win: v.over ? (v.a > v.b ? 100 : v.a < v.b ? 0 : 50) : v.win, puck: v.over ? v.brief : v.win + "%", sub: v.over ? "" : "win", paceA: v.over ? "" : String(v.paceA), paceB: v.over ? "" : String(v.paceB), ahead: Math.sign(v.a - v.b), colorA: colorOf(v.me), colorB: colorOf(v.opp),
    week: stale ? "As of " + formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(ctx.state.at) : "Week " + v.cur,
    nights: [0, 1, 2, 3, 4, 5, 6].map(i => ({ day: day(v.mon + i), a: one(got(v.me, i)), b: one(got(v.opp, i)), pa: one(v.byDay(v.me, v.mon + i)), pb: one(v.byDay(v.opp, v.mon + i)) })),
    plays: v.plays.map(([team, points, when, , name]) => ({ mine: team === v.me, name, day: day(when), points: "+" + say(points) })), ids: v.plays.map(p => p[3]) };
}
const spoken = d => (d.opp ? d.me + " " + d.a + ", " + d.opp + " " + d.b + ". " + (d.sub ? "Win prob " + d.puck + ", on pace for " + d.paceA + " to " + d.paceB : "Week " + d.puck.toLowerCase()) : d.me);

const STEP = 300000, tick = ctx => Math.floor(ctx.now / STEP) % 288;
function moves(ctx, d, soon, fire, wide) {
  if (!d.opp) return []; const m = tick(ctx), { FACES, HOME, edge, rays, aura, arm, leaf, pool, stars, pale, fit } = PAINT, box = wide ? { name: "large", k: 1, left: 0, top: 0 } : fit(ctx.width, ctx.height), { name, k, left, top } = box, f = wide ? [12, 12, ctx.width / 2 - 20, 166] : FACES[name], [x, y, w, h] = f;
  const go = { animation: { curve: "easeInOut", duration: 2, value: m } }, out = [];
  const put = (id, key, cx, cy, W, H, paint, o = {}) => out.push(Canvas({ id, key: id + key, label: "", width: W * k, height: H * k, offset: { x: left + (cx - W / 2) * k, y: top + (cy - H / 2) * k }, ...go, ...o }, (c, a, b) => { c.scale(k, k); paint(c, W, H); }));
  if (soon) {
    const S = h - 30;
    put("rays", d.look, x + w / 2, y + h / 2, S, S, rays, { rotation: m * 15 });
    [d.colorA, d.colorB].forEach((col, i) => put("lamp" + i, col, x + w * (i ? 0.76 : 0.24) + w * 0.07 * Math.sin(m * 1.3 + i * 2), y + h * (0.5 + 0.13 * Math.cos(m * 0.9 + i * 3)), h * 0.72, h * 0.72, (c, a, b) => pool(c, a, b, pale(col), 0.2)));
  } else if (fire) {
    const { cx, base, s, tiny } = HOME(f), S = 120 * s;
    put("glow", "", cx - 16 * s, base - 18 * s, S, S, (c, a, b) => pool(c, a, b, "#FFB45A", 0.5), { opacity: [0.35, 0.8, 0.5, 1][m % 4] });
    if (!tiny && !fire.rain) for (const i of [0, 1]) put("star" + i, "", x + w * 0.76, y + 27, w * 0.42, 40, (c, a, b) => stars(c, a, b, 7 + i * 6), { opacity: m % 2 === i ? 0.75 : 0.12 });
  } else {
    const R = Math.min(120, h * 0.8);
    [d.colorA, d.colorB].forEach((col, i) => put("light" + i, col, x + w * (0.5 + (i ? 0.24 : -0.24) + 0.17 * Math.sin(m * 0.8 + i * 2)), y + h * (0.45 + 0.12 * Math.cos(m * 0.7 + i)), R, R, (c, a, b) => pool(c, a, b, pale(col), 0.34)));
  }
  // The mobile leans to the side that is favored, and sways.
  if (name === "tall" && d.pond && !d.next && d.plays.length) {
    const L = d.pond.leaves, px = 171, py = 236, rad = Math.PI / 180, main = (50 - d.win) * 0.12 + 3 * Math.sin(m * 1.1), on = p => ctx.now >= p[3] && ctx.now < p[3] + 2.7 * HOUR, hang = (i, cx, cy, H) => {
      if (!L[i]) return; put("aura" + i, "", cx, cy + H - 24, 76, 76, aura, { opacity: on(L[i]) ? (m + i) % 2 ? 1 : 0.6 : 0 }); put("leaf" + i, L[i].join(), cx, cy + H / 2, 48, H, (c, a, b) => leaf(c, a, b, L[i], i));
    };
    out.push(Rectangle({ fill: "#221C18", width: 1.1 * k, height: 20 * k, offset: { x: left + (px - 0.55) * k, y: top + 216 * k } }));
    hang(0, px, py, 62); const two = [-1, 1].map(q => { const n = q < 0 ? 1 : 4, ex = px + q * 88 * Math.cos(main * rad), ey = py + q * 88 * Math.sin(main * rad) + 3, t = 9 * Math.sin(m * 0.9 + q * 1.3), sy = ey + 12; return { q, n, ex, ey, t, sy }; });
    put("arm", "", px, py, 184, 30, arm, { rotation: main });
    for (const { q, n, ex, ey, t, sy } of two) {
      out.push(Rectangle({ id: "wire" + q, fill: "#221C18", width: 1.1 * k, height: 12 * k, offset: { x: left + (ex - 0.55) * k, y: top + ey * k }, ...go }));
      hang(n, ex, sy, 72); put("sub" + q, "", ex, sy, 88, 30, arm, { rotation: t });
      [-1, 1].forEach((e, i) => hang(n + 1 + i, ex + e * 40 * Math.cos(t * rad), sy + e * 40 * Math.sin(t * rad) + 3, 46));
    }
  }
  return out;
}
// One number for all in the pulse file that can move a projection.
function newsOf(p) {
  const calls = g => Object.entries(g?.players ?? {}).map(([id, x]) => id + x.play).sort(), nets = g => (g?.games ?? []).flatMap(x => [x.ag, x.hg].map(z => (z?.id ?? "") + (z?.st ?? "")));
  const all = JSON.stringify([calls(p.gtd), calls(p.gtd?.next), nets(p.goalies), nets(p.goalies?.next), Object.entries(p.injuries ?? {}).map(([id, x]) => id + (x.st ?? "") + (x.ret ?? "")).sort(), Object.entries(p.roster?.owner ?? {}).map(([id, t]) => id + t).sort(), [...(p.roster?.ir ?? [])].sort()]);
  let h = 7; for (let i = 0; i < all.length; i++) h = (h * 31 + all.charCodeAt(i)) | 0;
  return h;
}

// This week's scores straight from ESPN, as the app reads them. live.json is rebuilt only every 10 minutes. On any trouble: null, and live.json counts.
const ESPN = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/fhl/seasons/2027/segments/0/leagues/1116025547?view=mTeam&view=mMatchupScore&view=mScoreboard";
const espn = async live => {
  try {
    const r = await Promise.race([fetch(ESPN, { headers: { "X-Fantasy-Filter": JSON.stringify({ schedule: { filterMatchupPeriodIds: { value: [+live.cur] } } }) } }), sleep(7000)]);
    if (!r?.ok) return null;
    const js = await r.json(), out = {};
    if (js.status?.currentMatchupPeriod !== +live.cur) return null;
    const names = Object.fromEntries(js.teams.map(t => [t.id, (t.name || (t.location ?? "") + " " + (t.nickname ?? "")).trim()])), old = tidy(live.scores);
    for (const g of js.schedule) if (g.matchupPeriodId === +live.cur) for (const side of [g.home, g.away]) {
      const name = names[side?.teamId], was = old[name];
      if (was == null) continue;
      out[name] = side.totalPointsLive != null ? Math.round(side.totalPointsLive * 100) / 100 : Math.max(was, side.totalPoints ?? 0);   // with no live total, never step back
    }
    return Object.keys(out).length === Object.keys(old).length ? out : null;
  } catch { return null; }
};
widget = {
  layout: 2,
  largeText: true,
  settings: { team: { title: "Team", type: "text", default: "RiverFrogs" } },
  initialState: { week: null, proj: null, at: 0 },
  // Every 5 minutes around the games, every 20 while none is on: iOS allows only so many reloads a day, so they are kept for the evening.
  refreshMinutes: storage.get("calm", 0) > Date.now() ? 20 : 5,
  async load(ctx, now) {
    const s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), mon = mondayOf(today);
    const [live, pulse, wx] = await Promise.all([get("live.json", ctx.now), get("pulse.json", ctx.now).catch(() => null), get("weather.json", ctx.now).catch(() => null)]);
    // The projections are done again each hour, at a tap, and as soon as a goalie, an injury, a roster or a play-or-sit call changes: else the win prob trails the app.
    const news = pulse ? newsOf(pulse) : s.proj?.news, fresh = !now && s.proj?.v === 3 && s.proj.mon === mon && s.proj.news === news && ctx.now - s.proj.at < HOUR && ctx.now >= s.proj.at;
    const [d, lineup] = fresh ? [] : await Promise.all([get("data.json", ctx.now), get("lines.json", ctx.now).catch(() => null)]);
    if (wx) s.sky = { g: wx.g ?? 0, code: wx.code ?? 0 };
    if (!live.scores || !live.matchups) throw new Error("live.json has no scores");
    const now5 = await espn(live);
    const proj = fresh ? s.proj : { ...project(d, pulse, lineup, today), at: ctx.now, news };
    if (+live.cur >= proj.cur) {
      const pairs = live.matchups.slice(0, 10).map(p => p.map(x => x.trim())), nights = new Map(), first = live.hist?.[0]?.t;
      for (const h of live.hist ?? []) nights.set(nightOf(h.t, zone), tidy(h.s));
      if (now5 && nights.size) nights.set(dayOf(ctx.now - 6 * HOUR, zone), now5);
      const all = (live.mv ?? []).map(m => [m[1].trim(), m[3], nightOf(m[0], zone), m[2], m[6]]).filter(m => m[4]).sort((a, b) => b[1] - a[1]);
      s.week = { cur: +live.cur, mon: first ? mondayOf(nightOf(first, zone)) : mon, pairs, scores: now5 ?? tidy(live.scores), nights: [...nights], plays: pairs.flatMap(p => all.filter(m => p.includes(m[0])).slice(0, 8)) };
    } else s.week = { cur: proj.cur, mon, pairs: proj.pairs, scores: proj.scores, nights: [], plays: [] };   // Monday, before the first live scores
    // What the fire needs. It is kept over midnight and over the change of the week.
    const hist = live.hist ?? [], N = hist.length && nightOf(hist.at(-1).t, zone), tot = o => Object.values(o).reduce((x, y) => x + y, 0);
    if (N) {
      const H = s.hearth?.day === N ? s.hearth : {}, was = tidy(hist.filter(h => nightOf(h.t, zone) < N).pop()?.s), last = now5 && dayOf(ctx.now - 6 * HOUR, zone) === N ? now5 : tidy(hist.at(-1).s);
      const games = Object.fromEntries(Object.entries(proj.teams).map(([t, l]) => [t, l.filter(g => nightOf(new Date(g[0]).toISOString(), zone) === N)]).filter(x => x[1].length).map(([t, l]) => [t, [Math.max(...l.map(g => g[0])), l.reduce((x, g) => x + g[1], 0)]]));
      const stars = Object.fromEntries(Object.entries(live.stars ?? {}).map(([t, l]) => [t.trim(), l.filter(x => !x[2]).slice(0, 5).map(x => x.slice(0, 2))]).filter(x => x[1].length)), of = o => Object.keys(o).length;
      if (tot(last) !== tot(was)) s.hearth = { day: N, cur: +live.cur, pairs: live.matchups.map(p => p.map(x => x.trim())), now: last, was, games: of(games) ? games : H.games ?? {}, stars: nightOf(live.ts, zone) === N && of(stars) ? stars : H.stars ?? {}, end: proj.drops.find(([a]) => dayOf(a, zone) === N)?.[1] ?? H.end ?? 0 };
    }
    s.proj = proj; s.at = ctx.now;
    const drop = nextDrop(ctx);
    storage.set("calm", drop ? drop - 20 * 60000 : proj.drops.some(([a, b]) => ctx.now >= a && ctx.now < b + NIGHT) ? 0 : ctx.now + 6 * HOUR);
  },
  // Every 5 minutes the moving parts glide on, 40 minutes ahead should iOS come late. At the first puck drop the clock gives way to the rink, and it comes back when the night is over.
  timeline(ctx) {
    const next = (ctx.state.proj?.drops ?? []).flatMap(([a, b]) => [a, b + NIGHT]).find(at => at > ctx.now), fs = fireside(ctx), up = !fs?.on ? 0 : ctx.now + ((30 - clock(ctx, ctx.now)) % 24) * HOUR + 60000, first = Math.ceil((ctx.now + STEP) / STEP) * STEP;
    const end = Math.min(next ?? Infinity, fs && fs.end > ctx.now ? fs.end : Infinity, up || Infinity), steps = [0, 1, 2, 3, 4, 5, 6, 7].map(m => first + m * STEP).filter(at => at <= end - STEP);
    return [...steps, fs && fs.end > ctx.now ? fs.end : 0, up && up < (next ?? Infinity) ? up : 0, next].filter((at, i, l) => at && l.indexOf(at) === i).sort((a, b) => a - b).map(at => ({ at }));
  },
  actions: { async refresh(ctx) { await widget.load(ctx, true); } },
  // To the top of a Smart Stack while players of this matchup are on the ice.
  relevantNow(ctx) {
    const v = view(ctx); if (v.wait) return false;
    return [v.me, v.opp].some(n => (ctx.state.proj.teams[n] ?? []).some(([x]) => ctx.now >= x && ctx.now < x + 3 * HOUR));
  },
  lockScreen: { circular: LOCK.circular, rectangular: LOCK.rectangular, inline: LOCK.inline },
  extraWide: ctx => widget.render(ctx),
  render(ctx) {
    let look = (partsOf(dayOf(ctx.now - 5 * HOUR, ctx.timeZone)).weekday) % 7; const all = facts(ctx);
    if (/frog/i.test(all.me) && /yeti|puckhead/i.test(all.opp)) look = 7;
    PAINT.use(look);
    const drop = nextDrop(ctx), wide = ctx.family === "extraWide", day = (wide || ctx.family === "extraLarge") && all.opp ? onIce(ctx, all) : null, { raw, ...more } = day ?? {}, { ids, ...rest } = { ...all, ...(drop || !all.plays.length ? more : null), pond: raw && !wide ? scene(ctx, raw) : null };
    // Before the first puck drop it is a clock, during the games it is the rink.
    const f = rest.opp ? fireside(ctx) : null, fire = f?.on ? {} : null;
    if (fire) {
      const eve = Math.abs(clock(ctx, ctx.now) - 11) < 6 ? "last night" : "tonight", { H, me, opp, won, lost, a, b } = f, top = [me, opp].flatMap(t => (H.stars[t] ?? []).map(x => ({ mine: t === me, name: x[0], day: "", points: say(x[1]) }))).sort((x, y) => y.points - x.points).slice(0, 8), best = top.find(x => x.mine), want = H.games[me]?.[1] ?? 0;
      const flat = Object.values(ctx.state.proj?.guys ?? {}).flatMap(g => Object.values(g).flat()), who = n => flat.find(g => g[0] === n), rec = ctx.state.proj?.rec?.[me], late = rec && rec[0] + rec[1] + rec[2] < H.cur ? 1 : 0, w = rec?.[0] + (won ? late : 0), l = rec?.[1] + (lost ? late : 0), tail = rec ? " · " + w + "–" + l + (rec[2] ? "–" + rec[2] : "") : "";
      Object.assign(rest, { opp, a: say(H.now[me]), b: say(H.now[opp]), colorB: colorOf(opp), ahead: Math.sign(H.now[me] - H.now[opp]), list: "Top performers", week: won || lost ? "Sunday" : eve, plays: top }, (won || lost) && { puck: won ? "Won" : "Lost", sub: "" });
      if (top.length) ids.splice(0, 99, ...top.map(x => who(x.name)?.[1] || ctx.state.week.plays.find(p => p[4] === x.name)?.[3] || 0));
      const heat = lost ? 0.6 : won || (want > 3 && a >= want * 1.2) ? 1.18 : want > 3 && a <= want * 0.7 ? 0.6 : 1;
      Object.assign(fire, { a: won || lost ? rest.a : say(a), b: won || lost ? rest.b : say(b), heat, cup: won ? 1 : 0, rain: lost ? 1 : 0, word: won || lost ? "final" : heat > 1 ? "big night" : heat < 1 ? "quiet night" : eve, line: won || lost ? (won ? "Week won" : "Week lost") + tail : rest.puck + (rest.sub && " " + rest.sub), best: best ? best.name.split(" ").slice(1).join(" ") + " led with " + best.points : "", snow: (ctx.state.sky?.g ?? 0) > 0 ? 1 : 0, dawn: eve === "last night" });
    }
    const soon = drop && rest.opp && !fire, under = fire && drop && ctx.family === "extraLarge", at = drop ? formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(drop) : "", d = { ...rest, look, fire, drop: soon ? at : "", next: under ? at : "", other: { Won: "Lost", Lost: "Won" }[rest.puck] ?? rest.puck };
    const from = Math.floor(ctx.now / 3e5) * 3e5, hand = soon || under ? { drop: d.drop, from: turnOf(ctx, from), span: Math.min(0.999, (drop - from) / HOUR / 12) * 2 * Math.PI } : null;
    const half = ctx.width / 2, step = Math.min(46, 306 / Math.max(1, d.plays.length)), spots = wide ? [...(soon ? [{ name: "drop", x: 40, y: 49, width: half - 76, height: 50 }, { name: "refresh", x: 24, y: 52, width: half - 44, height: 66 }, { name: "app", x: 24, y: 122, width: half - 44, height: 50 }] : [{ name: "app", x: 18, y: 18, width: half - 36, height: 78 }, { name: "refresh", x: 18, y: 98, width: half - 36, height: 72 }]), ...d.plays.map((p, index) => ({ name: "play", index, x: half + 14, y: 38 + index * step, width: half - 32, height: step }))]
      : places(ctx, d).map(p => ({ ...p, x: p.offset.x, y: p.offset.y }));
    return ZStack({ align: "topLeading", fullBleed: true, containerBackground: GROUND },
      Canvas({ key: JSON.stringify(d), label: soon ? "Puck drop at " + d.drop + ". " + spoken(d) : fire ? "Tonight " + fire.a + " to " + fire.b + ". " + spoken(d) : spoken(d), id: soon ? "clock" : fire ? "fire" : "ice", transition: "opacity" }, (c, w, h) => (wide ? broad(c, w, h, d) : picture(c, w, h, d))),
      moves(ctx, d, soon, fire, wide), hand && Canvas({ key: "arc" + JSON.stringify(hand), label: "" }, (c, w, h) => (under ? arc(c, [14, 214, 314, 122], hand) : wide ? arc(c, [12, 12, half - 20, 166], hand) : front(c, w, h, hand))),
      spots.filter(p => p.name === "drop").map(({ x, y, width, height }) => Text({ timerInterval: [ctx.now, drop], countsDown: true }, { font: { small: 31, medium: 38, extraLarge: 56 }[ctx.family] ?? 48, weight: "bold", color: "#FFFFFF", monospacedDigit: true, lineLimit: 1, minScale: 0.6, width, height, frameAlign: "center", textAlign: "center", offset: { x, y } })),
      spots.filter(p => p.name !== "drop").map(({ name, index, x, y, width, height }) => {
        const clear = Rectangle({ fill: "clear", width, height }), offset = { x, y };
        return name === "refresh" ? Button({ action: "refresh", label: "Refresh scores", offset }, clear)
          : name === "app" ? Link(SITE, { label: "Open the app", offset }, clear)
          : Link(ids[index] ? "https://www.espn.com/nhl/player/_/id/" + ids[index] : SITE, { label: d.plays[index].name + " " + d.plays[index].points + ", " + d.plays[index].day, offset }, clear);
      }));
  },
};

// PARTS: check.mjs adds all from here to the end. Leave it out when you copy this file.
function __parts() {
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
if (typeof when === "number" && Math.abs(when) < 1e7) return when;
const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
if (isNaN(date)) return NaN;
for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const share = (part, whole) => (!(whole > 0) || !(part > 0) ? 0 : part >= whole ? 100 : Math.min(Math.max(Math.round(part / whole * 100), 1), 99));
for (const [name, part] of Object.entries({ formatOf, dayOf, partsOf, sayDay, share })) globalThis[name] ??= part;
}
// END OF PARTS
