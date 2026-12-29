__parts(); const { picture, front, places, GROUND, broad, arc } = (() => {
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

function walnut(c, w, h) {
  const x0 = -14, W = w + 28;
  const g = c.createLinearGradient(0, 0, w * 0.5, h);
  g.addColorStop(0, "#6B4329"); g.addColorStop(0.45, "#4E301D"); g.addColorStop(1, GROUND);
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
    return [0.952 * far + cloud, 0.968 * far + cloud, 0.968 * far + cloud + 0.01];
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
  c.strokeStyle = mix(d.colorB, "#FFFFFF", 0.5); c.lineWidth = wide - 1; c.beginPath(); c.moveTo(mx, my); c.lineTo(x1, y1); c.stroke();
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
function rink(c, x, y, w, h, d, o) {
  const mid = x + w / 2, ly = y + h - o.lane, t = Math.max(0, Math.min(1, d.win / 100)), pad = o.pad;
  sheet(c, x, y, w, h, o.round, () => {
    c.lineWidth = 3.4; c.strokeStyle = "rgba(47,99,166,.42)"; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(mid + k * w * 0.17, ly - o.puck - 7); c.lineTo(mid + k * w * 0.17, y + h); c.stroke(); }
    c.lineWidth = 2.6; c.strokeStyle = "rgba(194,59,53,.62)"; c.beginPath(); c.moveTo(mid, d.paceA ? y + (o.line ?? o.score) + 5 : y); c.lineTo(mid, y + h); c.stroke();
    c.lineWidth = 1.3; c.strokeStyle = "rgba(47,99,166,.55)"; c.beginPath(); c.arc(mid, ly, o.puck + 6, 0, 7); c.stroke();
    c.lineWidth = 1.1; c.strokeStyle = "rgba(194,59,53,.4)"; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(mid + k * (w / 2 - 17), ly - o.puck - 4); c.lineTo(mid + k * (w / 2 - 17), y + h); c.stroke(); }
  });
  goal(c, x + 17, ly, 1, o.net, d.puck === "Lost"); goal(c, x + w - 17, ly, -1, o.net, d.puck === "Won");
  const room = w / 2 - pad - 11;
  const side = (name, score, pace, color, on, sx, align) => {
    put(c, name, sx, y + o.name, FUT(o.nameSize, 600), INK, room, align);
    c.save(); if (on) { c.shadowColor = "rgba(255,255,255,.9)"; c.shadowBlur = 0; c.shadowOffsetY = 1; } put(c, score, sx, y + o.score, DIN(o.scoreSize), on ? color : mix(color, "#5C6A72", 0.45), room - (pace ? o.gap : 0), align); c.restore();
  };
  side(d.me, d.a, d.paceA, d.colorA, d.ahead >= 0, x + pad, "left");
  if (d.paceA && o.line) put(c, "on pace " + d.paceA + " – " + d.paceB, mid, y + o.line, FUT(o.paceSize, 600), INK, 150, "center");
  else if (d.paceA) { put(c, "on pace", mid, y + o.score - 3 - o.paceSize * 1.15, FUT(o.wordSize, 500), SOFT, 80, "center"); put(c, d.paceA + " – " + d.paceB, mid, y + o.score - 3, FUT(o.paceSize, 600), INK, o.gap * 2, "center"); }
  if (d.opp) side(d.opp, d.b, d.paceB, d.colorB, d.ahead <= 0, x + w - pad, "right");
  const a = x + 20 + o.puck * 0.55, b = x + w - 20 - o.puck * 0.55, [px, py] = groove(c, a, ly, b, ly, t, d, 5.4);
  puck(c, px, py, o.puck, d, o.big, o.low);
}
// The score sheet that lies on the table, held by a brass clip.
function card(c, x, y, w, h) {
  c.save(); c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = 6; c.shadowOffsetY = 2; rr(c, x, y, w, h, 7); c.fillStyle = "#F3EBDA"; c.fill(); c.restore();
  c.save(); rr(c, x, y, w, h, 7); c.clip(); c.seed(5);
  const fiber = new Path2D(); for (let i = 0; i < 240; i++) { const px = x + c.random() * w, py = y + c.random() * h, a = c.random() * 6; fiber.moveTo(px, py); fiber.lineTo(px + 4 * Math.cos(a), py + 4 * Math.sin(a)); }
  ink(c, 0.4, "rgba(140,112,70,.22)", fiber);
  const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, "rgba(255,255,255,.4)"); g.addColorStop(1, "rgba(160,120,70,.16)"); c.fillStyle = g; c.fillRect(x, y, w, h); c.restore();
}
function rows(c, x, y, w, pitch, list) {
  list.forEach((p, i) => {
    const cy = y + pitch * i + pitch / 2;
    c.strokeStyle = "rgba(60,48,30,.18)"; c.lineWidth = 0.6; c.beginPath(); c.moveTo(x, y + pitch * i); c.lineTo(x + w, y + pitch * i); c.stroke();
    if (p.no) put(c, String(p.no), x + 6, cy + 5.6, DIN(17), p.color, 16, "center"); else { c.beginPath(); c.arc(x + 5, cy, 4.4, 0, 7); } if (p.no); else if (p.mine) { c.fillStyle = p.color; c.fill(); } else { c.strokeStyle = p.color; c.lineWidth = 1.8; c.stroke(); }
    const far = p.where ? 100 : 34; put(c, p.name, x + 17, cy + 4.8, FUT(14, 600), INK, w - 74 - far); put(c, p.where || p.day, x + w - 42, cy + 4.6, FUT(13, 500), SOFT, far, "right"); put(c, p.points, x + w, cy + 6.6, DIN(19), p.mine ? p.color : INK, 46, "right");
  });
}
// Points by night as lacquered pegs. What is still to come stands pale on top.
function pegs(c, x, y, w, h, d) {
  const base = y + h - 17, tall = h - 21, top = Math.max(20, ...d.nights.flatMap(n => [n.a + n.pa, n.b + n.pb])), step = w / 7, wide = Math.min(11, step * 0.27);
  c.strokeStyle = "rgba(60,48,30,.5)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, base + 0.5); c.lineTo(x + w, base + 0.5); c.stroke();
  d.nights.forEach((n, i) => {
    const mx = x + step * (i + 0.5);
    [[n.a, n.pa, d.colorA, -1], [n.b, n.pb, d.colorB, 1]].forEach(([got, more, color, k]) => {
      const px = mx + k * (wide / 2 + 1.3) - wide / 2, all = (got + more) / top * tall, solid = got / top * tall;
      if (all < 1) { disc(c, px + wide / 2, base - 3, 2, "rgba(60,48,30,.22)"); return; }
      const H = Math.max(all, 4);
      c.save(); rr(c, px, base - H, wide, H, [wide / 2, wide / 2, 0, 0]); c.clip();
      c.fillStyle = mix(color, "#F3EBDA", 0.68); c.fillRect(px, base - H, wide, H);
      if (solid > 0) { c.fillStyle = color; c.fillRect(px, base - solid, wide, solid); }
      c.fillStyle = "rgba(255,255,255,.38)"; c.fillRect(px + wide * 0.18, base - H, wide * 0.2, H); c.fillStyle = "rgba(20,10,0,.2)"; c.fillRect(px + wide * 0.76, base - H, wide * 0.24, H); c.restore();
    });
    put(c, n.day, mx, base + 13.5, FUT(12, 500), SOFT, step - 2, "center");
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
function face(c, f) {
  const [x, y, w, h] = f, mx = x + w / 2, my = y + h / 2;
  c.save(); c.shadowColor = "rgba(0,0,0,.65)"; c.shadowBlur = 5; c.shadowOffsetY = 1.5; rr(c, x - 3.4, y - 3.4, w + 6.8, h + 6.8, 31.4); c.fillStyle = "#160C06"; c.fill(); c.restore();
  const b = c.createLinearGradient(x, y, x + w * 0.7, y + h); for (const [k, col] of [[0, "#FFF2C4"], [0.25, "#CFA650"], [0.5, "#8B6526"], [0.75, "#EBCD80"], [1, "#A67C32"]]) b.addColorStop(k, col);
  rr(c, x - 2.6, y - 2.6, w + 5.2, h + 5.2, 30.6); c.fillStyle = b; c.fill();
  c.save(); rr(c, x, y, w, h, 28); c.clip();
  // Sunburst enamel: light turns round the middle of the face.
  const sun = c.createConicGradient(-2.4, mx, my); for (const [k, col] of [[0, "#2F747A"], [0.1, "#1B525A"], [0.27, "#0F373F"], [0.42, "#1C555C"], [0.52, "#266670"], [0.63, "#12404A"], [0.8, "#0E343C"], [0.92, "#1D5860"], [1, "#2F747A"]]) sun.addColorStop(k, col);
  c.fillStyle = sun; c.fillRect(x, y, w, h);
  c.seed(9); const fine = new Path2D(), dark = new Path2D(); for (let i = 0; i < 320; i++) { const a = c.random() * 6.2832, p = i % 2 ? fine : dark; p.moveTo(mx + Math.cos(a) * 6, my + Math.sin(a) * 6); p.lineTo(mx + Math.cos(a) * w, my + Math.sin(a) * w); }
  ink(c, 0.4, "rgba(190,236,236,.075)", fine); c.strokeStyle = "rgba(0,14,18,.12)"; c.stroke(dark);
  c.save(); c.translate(mx, my); c.scale(w / h, 1); const deep = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.5); deep.addColorStop(0, "rgba(4,24,30,.62)"); deep.addColorStop(0.7, "rgba(4,24,30,.5)"); deep.addColorStop(1, "rgba(4,24,30,.12)"); c.fillStyle = deep; c.fillRect(-w, -h, w * 2, h * 2); c.restore();
  c.save(); c.filter = "blur(3px)"; c.lineWidth = 7; c.strokeStyle = "rgba(0,10,13,.6)"; rr(c, x - 3, y - 3, w + 9, h + 9, 31); c.stroke(); c.restore();
  c.restore();
  const minutes = new Path2D(), hours = new Path2D();
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, p = i % 5 ? minutes : hours, [x0, y0] = edge(f, a, 3), [x1, y1] = edge(f, a, i % 5 ? 5.4 : 8.6); p.moveTo(x0, y0); p.lineTo(x1, y1); }
  c.lineCap = "butt"; ink(c, 0.7, "rgba(251,240,218,.5)", minutes); ink(c, 2.2, CREAM, hours);
  rr(c, x + 13, y + 13, w - 26, h - 26, 15); c.lineWidth = 2.6; c.strokeStyle = "rgba(251,240,218,.1)"; c.stroke();
}
// The orange line from now to the puck drop, with a puck at its end. It is drawn anew every 10 minutes.
function arc(c, f, d) {
  const line = new Path2D(), n = Math.max(2, Math.ceil(d.span / 0.02)); for (let i = 0; i <= n; i++) { const p = edge(f, d.from + d.span * i / n, 13); i ? line.lineTo(...p) : line.moveTo(...p); }
  c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = "#FF8436"; c.lineWidth = 3.8; c.stroke(line);
  const [ax, ay] = edge(f, d.from, 13), [bx, by] = edge(f, d.from + d.span, 13);
  disc(c, ax, ay, 3.3, CREAM); disc(c, bx, by, 5.4, "#0B0E10"); c.strokeStyle = CREAM; c.lineWidth = 1.5; c.stroke();
}
const pale = color => mix(color, "#FFEBD0", 0.62);
function before(c, f, d, o) {
  const [x, y, w, h] = f, mid = x + w / 2, left = x + 25, right = x + w - 25, low = y + h; face(c, f);
  put(c, "puck drop " + d.drop, left, y + o.top, FUT(o.word, 700), GLOW, w / 2 - 25, "left"); if (d.paceA) put(c, "pace " + d.paceA + " – " + d.paceB, right, y + o.top, FUT(o.word, 600), TAN, w / 2 - 34, "right");
  put(c, d.a, left, low - o.score, DIN(o.size), pale(d.colorA), 84); put(c, d.b, right, low - o.score, DIN(o.size), pale(d.colorB), 84, "right");
  put(c, d.puck + (d.sub && " " + d.sub), mid, low - o.win, FUT(o.big, 700), "#FFFFFF", o.room ?? 104, "center");
  put(c, d.me, left, low - (o.low ?? 23), FUT(o.name ?? o.word, 600), CREAM, w / 2 - 30); put(c, d.opp, right, low - (o.low ?? 23), FUT(o.name ?? o.word, 600), CREAM, w / 2 - 30, "right");
}
const MID = { top: 33, word: 13.5, score: 38, size: 24, win: 38.5, big: 17 }, HIGH = { top: 40, word: 14.5, score: 44, size: 42, win: 46, big: 23, name: 17, low: 24, room: 84 }, TOP = { top: 36, word: 14, score: 40, size: 32, win: 41, big: 20 };
const LONG = { lane: 32, puck: 25, net: 1, round: 26, pad: 14, name: 23, nameSize: 15, score: 65, scoreSize: 45, gap: 40, paceSize: 14, wordSize: 13, big: 17, low: 13 };
const WIDE = { lane: 38, puck: 29, net: 1.12, round: 34, pad: 16, name: 27, nameSize: 16, score: 76, scoreSize: 52, gap: 42, paceSize: 15, wordSize: 13, big: 20, low: 14 };
const DEEP = { lane: 43, puck: 32, net: 1.28, round: 34, pad: 16, name: 28, nameSize: 18, score: 81, scoreSize: 57, gap: 0, paceSize: 14, wordSize: 14, big: 23, low: 15, line: 99 };
const paint = d => d.plays.map(p => ({ ...p, color: p.mine ? d.colorA : d.colorB }));
// The Riverbank of the app, seen through a long window. Today's players are frogs in their team's colors: on the bank before the games, on the frozen river during them.
const PAL = {
  day: ["#A9C3BF", "#ECDCBB", "#A3B3AC", "#6F8B89", "#3A5648", "#A39D62", "#5B9294", "#2B606B", "#F7EBC6"], dawn: ["#C79A86", "#EFD5AE", "#B5A3A0", "#857F88", "#46554C", "#A4925F", "#8F8F95", "#4F6875", "#F9DFAE"],
  dusk: ["#6D6680", "#DC9C74", "#8A7688", "#5E5870", "#31443F", "#7D744F", "#80717F", "#3B4C61", "#F3BD84"], night: ["#16233A", "#3B4F63", "#40536A", "#2C3E52", "#1B2F30", "#3D4A3E", "#33566A", "#19344A", "#EFE5C4"] };
const shape = (c, d, fill, line, wide = 0.45) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (line) { c.strokeStyle = line; c.lineWidth = wide; c.lineCap = c.lineJoin = "round"; c.stroke(p); } };
// 1 frog, as the app draws him: 22 wide, his feet at y 9.
function frog(c, x, y, s, f, o = {}) {
  const [no, a, b, goalie] = f, body = mix(a, "#8A7A5E", 0.14), rim = mix(b, "#241C16", 0.2), dark = mix(a, "#1D1A18", 0.45), skin = "#637743", ink = "#2D3326", flip = o.flip ? -1 : 1;
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = o.ice ? "rgba(40,70,88,.26)" : "rgba(32,27,24,.24)"; c.beginPath(); c.ellipse(1, 8.7, 10.5, 1.9, 0, 0, 7); c.fill();
  c.rotate(o.lean ?? 0); c.scale(flip, 1);
  for (const k of [-1, 1]) { c.save(); c.scale(k, 1); shape(c, "M4.2 3.1 Q6.2 3.4 6.2 5.1 L8.8 7.5 Q11.1 8.1 10.5 9.2 Q9.7 10 7.2 9.1 L4.8 7.2 Q3.5 5.6 2.8 4Z", skin, "#333F29");
    if (goalie) shape(c, "M3.4 3 L9 3.4 L10.4 8.8 L4.8 9.6Z", "#EFE8D8", rim, 0.6);
    if (o.ice) shape(c, "M5.6 10.2 L11.6 10", null, "#4A5A63", 0.9);
    shape(c, "M6.8 -1.5 Q9.1 -2.2 10.2 -.1 L11.1 2.4 Q11.3 3.8 9.8 4.2 L7 2.4", body, dark); shape(c, "M10.6 3.1 Q12.1 3.4 11.4 4.6", null, skin, 1.2); c.restore(); }
  shape(c, "M-8.6 0 Q-8.4 -6.4 0 -6.4 Q8.4 -6.4 8.6 0 Q8.4 6.4 0 6.4 Q-8.4 6.4 -8.6 0Z", "#72844A", "#333F29");
  shape(c, "M-8.5 -.4 Q-8.3 -1.6 -6 -1.7 H6 Q8.3 -1.6 8.5 -.4 L8 3.6 Q0 7.6 -8 3.6Z", body, dark); shape(c, "M-8.1 2.6 Q0 6.4 8.1 2.6", null, rim, 1.1); shape(c, "M8.5 -.4 L8 3.6 Q4.4 5.6 .6 5.7 Q5.6 3 5.2 -1.7 H6 Q8.3 -1.6 8.5 -.4Z", "rgba(33,28,24,.2)");
  for (const k of [-1, 1]) { c.save(); c.scale(k, 1); shape(c, "M1.1 -4.6 Q1.1 -8.7 3.9 -8.7 Q7 -8.7 7 -4.6Z", "#7C8C4E", "#333F29", 0.4); c.restore(); disc(c, k * 3.9, -5.7, 1.9, "#CDA65C"); c.fillStyle = "#1F1B17"; c.beginPath(); c.ellipse(k * 3.9 + 0.1, -5.35, 1.15, 0.7, 0, 0, 7); c.fill();
    c.save(); c.scale(k, 1); shape(c, "M1.7 -5.7 Q1.9 -8.1 3.9 -8.1 Q5.9 -8.1 6.1 -5.7 Q3.9 -6.9 1.7 -5.7Z", "#909C6C", ink, 0.35); c.restore(); }
  shape(c, "M-4.6 -2.9 Q-2.4 -2.1 0 -2.3 Q2.4 -2.1 4.6 -2.9", null, ink, 0.55);
  const shell = goalie ? body : "#F1EBDA"; shape(c, "M-7.6 -4.6 Q-7.9 -12.8 0 -13 Q7.9 -12.8 7.6 -4.6 L5.8 -4.6 Q5.2 -6.6 3.9 -6.8 L-3.9 -6.8 Q-5.2 -6.6 -5.8 -4.6Z", shell, "#5E5A52", 0.4); shape(c, "M-6.6 -10 Q0 -12.4 6.6 -10", null, goalie ? "#F1EBDA" : body, 1.2);
  for (const k of [-1, 1]) { c.beginPath(); c.roundRect(k * 6.7 - 1.3, -6.4, 2.6, 3.8, 0.9); c.fillStyle = shell; c.fill(); c.strokeStyle = "#8A867C"; c.lineWidth = 0.3; c.stroke(); }
  if (goalie) shape(c, "M-4.8 -6.6 L-4.4 -2.4 M-1.6 -6.8 V-1.9 M1.6 -6.8 V-1.9 M4.8 -6.6 L4.4 -2.4 M-5.6 -4.6 H5.6", null, "rgba(240,238,230,.85)", 0.5);
  const stick = o.ice ? "M4.4 -.6 L13 8.6" : "M7.4 -6.6 L12.8 8.1"; shape(c, stick, null, "#241E1A", 2.1); shape(c, stick, null, "#C99B5C", 1.4);
  shape(c, "M12 6.9 L13.4 7 Q16 7.1 18.7 6.4 Q19.4 7.5 18.7 8.7 Q15.4 9.5 12.6 9.3 Q11.8 8.5 12 6.9Z", "#2A2522", "#14110F", 0.4); disc(c, o.ice ? 9 : 10.9, o.ice ? 4.3 : 3.1, 1.3, skin);
  c.scale(flip, 1); if (no) { c.ornament = true; c.font = "800 6.6px system-ui"; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineWidth = 1.3; c.strokeStyle = "#1D1A18"; c.lineJoin = "round"; c.strokeText(String(no), 0, 4.4, 11); c.fillStyle = "#F8F1DF"; c.fillText(String(no), 0, 4.4, 11); c.ornament = false; }
  c.restore();
}
function pond(c, x, y, w, h, d) {
  const { k, g, fall, ice, frogs } = d.pond, [s1, s2, m1, m2, tr, g1, w1, w2, sun] = PAL[k], night = k === "night", snow = g > 0 || ice, land = g ? mix(night ? "#5E7182" : "#E9E6DC", g1, g === 1 ? 0.22 : 0.04) : g1, X = u => x + u * w / 318, hz = y + 50;
  bezel(c, x, y, w, h, 14);
  c.save(); rr(c, x, y, w, h, 14); c.clip(); c.lineCap = "round"; c.seed(31);
  // Dry brush: many short strokes of 1 color in 1 path.
  const brush = (n, x0, y0, W, H, len, wide, color, slope = 0) => { const p = new Path2D(); for (let i = 0; i < n; i++) { const a = x0 + c.random() * W, b = y0 + c.random() * H, l = len * (0.4 + c.random()); p.moveTo(a, b); p.quadraticCurveTo(a + l / 2, b + slope * l / 2 + (c.random() - 0.5) * 1.6, a + l, b + slope * l); } ink(c, wide, color, p); };
  const sky = c.createLinearGradient(0, y, 0, hz); sky.addColorStop(0, s1); sky.addColorStop(1, s2); c.fillStyle = sky; c.fillRect(x, y, w, h);
  const glow = c.createRadialGradient(X(238), y + 17, 0, X(238), y + 17, 62); glow.addColorStop(0, night ? "rgba(239,229,196,.35)" : "rgba(255,240,200,.8)"); glow.addColorStop(1, "rgba(255,240,200,0)"); c.fillStyle = glow; c.fillRect(x, y, w, 60);
  disc(c, X(238), y + 17, 7.5, sun);
  if (night) { const st = new Path2D(); for (let i = 0; i < 42; i++) { const a = x + c.random() * w, b = y + c.random() * 34; st.moveTo(a, b); st.lineTo(a + 0.1, b); } ink(c, 1.1, "rgba(245,238,214,.75)", st); }
  brush(90, x - 10, y, w, 46, 34, 1.6, night ? "rgba(120,150,180,.09)" : "rgba(255,250,232,.17)"); brush(60, x - 10, y, w, 30, 30, 1.4, "rgba(40,70,80,.06)");
  for (const [cx, cy, cw] of [[96, 13, 44], [172, 25, 34], [286, 27, 38]]) { brush(11, X(cx) - cw / 2, y + cy - 2, cw * 0.7, 4, cw * 0.4, 2.2, night ? "rgba(150,172,196,.32)" : "rgba(252,245,226,.72)"); brush(5, X(cx) - cw / 2, y + cy + 2.4, cw * 0.7, 1.5, cw * 0.36, 1.2, "rgba(110,130,138,.25)"); }
  // Mountains with snow on their lit side.
  const peak = (a, top, b, col, light) => { c.beginPath(); c.moveTo(X(a), hz); c.lineTo(X((a + b) / 2 - 3), y + top); c.lineTo(X((a + b) / 2 + 2), y + top + 1.5); c.lineTo(X(b), hz); c.closePath(); c.fillStyle = col; c.fill(); c.beginPath(); const mx = (a + b) / 2, H = 50 - top; c.moveTo(X(mx - 3), y + top); c.lineTo(X(mx - H * 0.36), y + top + H * 0.42); c.lineTo(X(mx - H * 0.14), y + top + H * 0.34); c.lineTo(X(mx - 2), y + top + H * 0.52); c.lineTo(X(mx + 3), y + top + H * 0.3); c.closePath(); c.fillStyle = light; c.fill(); };
  const lit = night ? "rgba(170,190,206,.4)" : "rgba(249,243,228,.75)"; peak(92, 26, 150, m1, lit); peak(182, 28, 232, m1, lit); peak(122, 15, 186, mix(m1, m2, 0.5), lit); peak(160, 22, 210, m2, lit);
  const wood = new Path2D(); for (let i = 0; i < 150; i++) { const a = x + c.random() * w, H = 4 + c.random() * 6; wood.moveTo(a - 2, hz + 3); wood.lineTo(a, hz - H + 2); wood.lineTo(a + 2, hz + 3); } c.fillStyle = mix(tr, m2, 0.35); c.fill(wood); c.fillRect(x, hz, w, 4);
  // Far bank, a low hill at the left for the Keep.
  c.beginPath(); c.moveTo(x, y + 45); c.quadraticCurveTo(X(46), y + 40, X(98), y + 53); c.lineTo(x + w, y + 53); c.lineTo(x + w, y + 70); c.lineTo(x, y + 70); c.closePath(); c.fillStyle = mix(land, m2, 0.12); c.fill(); brush(50, x, y + 48, w, 18, 13, 1.1, snow ? "rgba(255,253,244,.35)" : "rgba(60,64,34,.16)");
  const spruce = (u, base, H) => { const a = X(u), b = y + base; for (const [q, W] of [[0, 0.2], [0.3, 0.29], [0.6, 0.38]]) { c.beginPath(); c.moveTo(a, b - H + q * H * 0.9); c.lineTo(a + H * W, b - H + (q + 0.42) * H * 0.95); c.lineTo(a - H * W, b - H + (q + 0.42) * H * 0.95); c.closePath(); c.fillStyle = mix(tr, "#101C18", q * 0.35); c.fill(); if (g) { c.strokeStyle = "rgba(248,246,236,.7)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(a, b - H + q * H * 0.9); c.lineTo(a - H * W * 0.8, b - H + (q + 0.36) * H * 0.95); c.stroke(); } } };
  for (const [u, b, H] of [[10, 57, 15], [19, 60, 12], [78, 59, 14], [87, 61, 11], [214, 58, 12], [224, 60, 15], [306, 62, 21]]) spruce(u, b, H);
  // The Keep.
  const kx = X(48), kb = y + 55, pink = mix("#E3A79B", s1, night ? 0.45 : 0.08), lamp = night || k === "dusk" ? "#FFD27A" : "#6D5A54"; c.fillStyle = pink; c.fillRect(kx - 13, kb - 37, 26, 37); c.fillStyle = "rgba(70,30,30,.17)"; c.fillRect(kx + 4, kb - 37, 9, 37); c.fillStyle = mix("#F1E3C9", s1, night ? 0.5 : 0); c.fillRect(kx - 15, kb - 40, 30, 4); for (let i = 0; i < 6; i++) c.fillRect(kx - 15 + i * 5.4, kb - 42.5, 3, 3);
  c.beginPath(); c.moveTo(kx - 10, kb - 42); c.lineTo(kx, kb - 51); c.lineTo(kx + 10, kb - 42); c.closePath(); c.fillStyle = mix("#5E958D", s1, night ? 0.5 : 0); c.fill(); shape(c, "M" + kx + " " + (kb - 51) + "V" + (kb - 57), null, "#3A2A20", 0.8); shape(c, "M" + kx + " " + (kb - 57) + "l6 2 l-6 2Z", "#3F6B45");
  c.fillStyle = lamp; for (let q = 0; q < 4; q++) for (const u of [-7, 0, 7]) { c.beginPath(); c.roundRect(kx + u - 1.4, kb - 34 + q * 7, 2.8, 4, [1.4, 1.4, 0, 0]); c.fill(); } c.fillStyle = "#4A2A1C"; c.beginPath(); c.roundRect(kx - 3, kb - 6.5, 6, 6.5, [3, 3, 0, 0]); c.fill(); c.fillStyle = "#2F6B4A"; for (const u of [-11.6, 9.4]) c.fillRect(kx + u, kb - 32, 2.2, 13);
  // The visitors' cabin in their color.
  const vx = X(272), vb = y + 61; c.beginPath(); c.moveTo(vx - 19, vb); c.lineTo(vx, vb - 31); c.lineTo(vx + 19, vb); c.closePath(); c.fillStyle = mix(d.colorB, "#3A2A20", 0.25); c.fill(); c.beginPath(); c.moveTo(vx - 12, vb); c.lineTo(vx, vb - 22); c.lineTo(vx + 12, vb); c.closePath(); c.fillStyle = night || k === "dusk" ? "#F6C878" : "#B9CDCB"; c.fill(); shape(c, "M" + vx + " " + vb + "V" + (vb - 22) + "M" + (vx - 7) + " " + (vb - 8) + "H" + (vx + 7), null, "#3E2B1D", 1); if (g) shape(c, "M" + (vx - 19) + " " + (vb - 1) + "L" + vx + " " + (vb - 32) + "L" + (vx + 19) + " " + (vb - 1), null, "#F4F0E4", 1.8);
  // The river, or the rink.
  const top = y + 63, low = ice ? y + h : y + 86, bed = c.createLinearGradient(0, top, 0, low); if (ice) { bed.addColorStop(0, mix("#C9DCE3", s1, night ? 0.45 : 0.1)); bed.addColorStop(1, mix("#EDF3F3", s1, night ? 0.35 : 0)); } else { bed.addColorStop(0, w1); bed.addColorStop(1, w2); }
  c.beginPath(); c.moveTo(x, top + 1); for (let i = 0; i <= 12; i++) c.lineTo(x + w * i / 12, top + Math.sin(i * 1.7) * 1.3); c.lineTo(x + w, low); c.lineTo(x, low); c.closePath(); c.fillStyle = bed; c.fill();
  if (ice) {
    // Boards, lines and nets.
    c.fillStyle = "#EFE8D8"; c.fillRect(x, top - 4, w, 6); c.fillStyle = "#D8AC3C"; c.fillRect(x, top + 1.4, w, 1.4); c.strokeStyle = "rgba(60,50,40,.35)"; c.lineWidth = 0.6; c.beginPath(); for (let i = 0; i < 14; i++) { c.moveTo(x + 11 + i * 23, top - 4); c.lineTo(x + 11 + i * 23, top + 2); } c.stroke();
    for (const [u, col, W] of [[159, "rgba(190,58,52,.6)", 2.6], [104, "rgba(52,96,156,.5)", 3.2], [214, "rgba(52,96,156,.5)", 3.2]]) { c.strokeStyle = col; c.lineWidth = W; c.beginPath(); c.moveTo(X(u), top + 3); c.lineTo(X(159 + (u - 159) * 1.35), y + h); c.stroke(); }
    c.strokeStyle = "rgba(190,58,52,.45)"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(X(159), y + 97, 34, 12, 0, 0, 7); c.stroke();
    for (const k2 of [-1, 1]) { const nx = X(159 + k2 * 143), ny = y + 84; c.save(); c.translate(nx, ny); c.scale(k2, 1); shape(c, "M-7 14 L-7 -7 Q-6 -9 -3 -9 L6 -9 L11 14Z", "rgba(250,252,250,.55)"); const net = new Path2D(); for (let i = 0; i < 6; i++) { net.moveTo(-7 + i * 3, -8); net.lineTo(-7 + i * 3.4, 14); net.moveTo(-7, -5 + i * 3.6); net.lineTo(10, -5 + i * 3.6); } ink(c, 0.4, "rgba(60,72,80,.5)", net); shape(c, "M-7 14 L-7 -7 Q-6 -9 -3 -9 L6 -9", null, "#BC3A34", 1.9); c.restore(); }
    brush(120, x, top + 6, w, h - 70, 16, 0.55, "rgba(255,255,255,.8)", 0.05); brush(50, x, top + 6, w, h - 70, 14, 0.5, "rgba(80,120,140,.22)", -0.05);
  } else {
    brush(70, x, top + 3, w, 19, 22, 0.9, "rgba(233,243,236,.34)"); brush(40, x, top + 3, w, 19, 18, 1.2, "rgba(16,50,60,.2)");
    c.beginPath(); c.moveTo(x, y + 87); for (let i = 0; i <= 10; i++) c.lineTo(x + w * i / 10, y + 84 + Math.sin(i * 2.1 + 1) * 2); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); c.fillStyle = land; c.fill();
    brush(110, x, y + 88, w, h - 88, 15, 1.2, g ? "rgba(255,254,246,.5)" : "rgba(214,204,128,.24)"); brush(80, x, y + 89, w, h - 90, 12, 1, g ? "rgba(96,122,140,.16)" : "rgba(56,60,28,.2)");
  }
  // The frogs: a goalie keeps the net at the left on the ice. Those further back come first.
  const n = frogs.length, net = ice ? frogs.findIndex(f => f[3]) : -1, spots = [];
  if (net >= 0) spots.push([frogs[net], X(36), y + 92, 1.45, {}]);
  const rest = frogs.filter((f, i) => i !== net), RINK = [[92, 85, 1.35], [150, 102, 1.7], [206, 86, 1.35], [252, 101, 1.65], [84, 103, 1.65], [262, 82, 1.25], [152, 79, 1.2]], m = rest.length;
  rest.forEach((f, i) => { if (ice) { const [u, v, s] = RINK[i % RINK.length]; spots.push([f, X(u), y + v, s, { flip: i % 3 === 1, lean: i % 3 === 1 ? 0.09 : -0.09 }]); } else { const step = 318 / (m + 0.35), back = i % 2; spots.push([f, X(step * (i + 0.62)) - 3, y + (back ? 92 : 103), back ? 1.45 : 1.68, { flip: i % 4 === 3 }]); } });
  spots.sort((a, b) => a[2] - b[2]).forEach(([f, a, b, s, o]) => frog(c, a, b, s, f, { ...o, ice }));
  if (ice) { c.fillStyle = "#15181A"; c.beginPath(); c.ellipse(X(192), y + 113, 4.4, 1.9, 0, 0, 7); c.fill(); c.fillStyle = "#3A4144"; c.beginPath(); c.ellipse(X(192), y + 112, 4.4, 1.7, 0, 0, 7); c.fill(); }
  if (fall) { const p = new Path2D(); for (let i = 0; i < 130; i++) { const a = x + c.random() * w, b = y + c.random() * h; p.moveTo(a, b); p.lineTo(a + (fall === "rain" ? -1.4 : 0.1), b + (fall === "rain" ? 6 : 0.1)); } ink(c, fall === "rain" ? 0.6 : 1.8, fall === "rain" ? "rgba(220,232,236,.5)" : "rgba(255,255,255,.85)", p); }
  c.filter = "blur(2.4px)"; c.lineWidth = 6; c.strokeStyle = "rgba(20,14,8,.42)"; rr(c, x - 2, y - 2, w + 6, h + 6, 16); c.stroke(); c.restore();
}
// After the last game: the Keep on its hill with the lamps lit, a guard at the gate with a lantern, and the night's result in the sky.
function halo(c, x, y, r, a, col = "255,196,96") { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(" + col + "," + a + ")"); g.addColorStop(0.4, "rgba(" + col + "," + a * 0.38 + ")"); g.addColorStop(1, "rgba(" + col + ",0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
// The castle guard of the app: kettle helmet, green tabard, shield, halberd, and a lantern in his other hand.
function guard(c, x, y, s, flip) {
  const ST = "#A9AFB4", SD = "#6A7076", GD = "#C9A24A", GR = "#24583B", RD = "#9C3A2C", sk = "#72844A", ln = "#333F29";
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = "rgba(10,14,26,.4)"; c.beginPath(); c.ellipse(1, 8.8, 11, 1.9, 0, 0, 7); c.fill(); c.scale(flip ? -1 : 1, 1);
  shape(c, "M-11 9.2V-22", null, "#5A3A26", 1.3); shape(c, "M-11 -27.5l1 1.8-1 4-1-4Z", ST, SD, 0.35); shape(c, "M-11.6 -21.6Q-16.8 -20.6 -16.3 -15.2Q-14.2 -17.4 -11.6 -16.8Z", ST, SD, 0.4); shape(c, "M-10.4 -20.6l3-1-3-.9Z", ST, SD, 0.3); shape(c, "M-11.8 -16.4h1.6l.4 2.6-.5 2-.7-1.4-.8 1.4-.4-2Z", RD);
  shape(c, "M-4.6 5.4V7.6M4.6 5.4V7.6", null, sk, 2.4); shape(c, "M-7.8 7h5.2l1 1.9h-7q-.6-1.2.8-1.9ZM2.6 7h5.2q1.4.7.8 1.9h-7Z", "#3A2618", "#1D130C", 0.3);
  shape(c, "M-7.6 .4Q-7.6 -6 0 -6Q7.6 -6 7.6 .4Q7.6 7 0 7Q-7.6 7 -7.6 .4Z", sk, ln);
  shape(c, "M5.2 -2.2Q8.8 -1.8 10.6 .2", null, SD, 3); shape(c, "M5.2 -2.2Q8.8 -1.8 10.6 .2", null, ST, 2); 
  shape(c, "M-5.6 -2.6H5.6L6.2 6.2H-6.2Z", GR, GD, 0.55); shape(c, "M0 -2.6V6.2", null, RD, 1.6); shape(c, "M0 -.6l1.8 2.2-1.8 2.2-1.8-2.2Z", GD, "#8A6A24", 0.3); shape(c, "M-6 4.5H6", null, "#3A2618", 1.1);
  shape(c, "M-12.4 -3H-3.8V2Q-3.8 6.4 -8.1 8.4Q-12.4 6.4 -12.4 2Z", GR, GD, 0.75); shape(c, "M-8.1 -.6l2 2.5-2 2.5-2-2.5Z", GD, "#8A6A24", 0.3);
  for (const k of [-4, 4]) { disc(c, k, -6.2, 2.7, "#7C8C4E"); disc(c, k, -6, 1.5, "#E3C27A"); disc(c, k + 0.3, -5.7, 0.8, "#1F1B17"); shape(c, "M" + (k - 1.7) + " -6.5h3.4", null, ln, 0.8); }
  shape(c, "M-3.6 -3.6Q0 -2 3.6 -3.6", null, ln, 0.6); shape(c, "M-9.6 -8.2Q0 -17.6 9.6 -8.2Z", ST, SD, 0.5); shape(c, "M-11 -8.2H11", null, SD, 1.4); shape(c, "M0 -16.6V-12.8", null, RD, 1.7);
  halo(c, 12, 5, 17, 0.75); shape(c, "M10.8 .4Q12 -.6 12 1.6", null, "#2E2A26", 0.5); shape(c, "M10 2H14L13.6 7.6H10.4Z", "#FFDF8E", "#2E2A26", 0.6); shape(c, "M9.8 1.9H14.2M10.2 7.8H13.8M12 2V7.6", null, "#2E2A26", 0.7); disc(c, 11.2, 0.3, 1.5, sk); c.restore();
}
function castle(c, x, y, s, lit, snow, cup) {
  c.save(); c.translate(x, y); c.scale(s, s); const P = "#B8807E", Q = "#9A6A70", T = "#D9C5AE", B = "#7D5056", R1 = "#4F7F7E", R2 = "#386365", W = "#EEF2F4", IN = "#2A2438";
  const block = (a, b, w, h, col) => { c.fillStyle = col; c.fillRect(a, b, w, h); const p = new Path2D(); for (let i = 0; i < h / 4.4; i++) for (let k = 0; k < w / 15; k++) { const u = a + c.random() * (w - 5), v = b + 2 + i * 4.4; p.moveTo(u, v); p.lineTo(u + 4, v); } ink(c, 0.7, "rgba(255,214,190,.2)", p); };
  const flag = (a, b, h, w, col) => { shape(c, "M" + a + " " + b + "v" + -h, null, "#241C1A", 0.9); shape(c, "M" + a + " " + (b - h) + "q" + w / 2 + " 1 " + w + " " + w * 0.26 + "l" + -w + " " + w * 0.26 + "Z", col); };
  const win = (a, b, w, h, on) => { if (on) halo(c, a, b - h / 2, w * 1.9, 0.5); shape(c, "M" + (a - w / 2) + " " + b + "v" + (w / 2 - h) + "a" + w / 2 + " " + w / 2 + " 0 0 1 " + w + " 0v" + (h - w / 2) + "Z", on ? "#FFD27A" : IN, "#4A2D2C", 0.9); if (on) { shape(c, "M" + (a - w / 2 + 0.8) + " " + (b - 0.6) + "v" + -h * 0.36 + "h" + (w - 1.6) + "v" + h * 0.36 + "Z", "rgba(255,240,190,.6)"); } shape(c, "M" + a + " " + b + "v" + -h + "M" + (a - w / 2) + " " + (b - h * 0.42) + "h" + w, null, "#4A2D2C", 0.7); if (snow) shape(c, "M" + (a - w / 2 - 1) + " " + (b + 0.7) + "h" + (w + 2), null, W, 1.4); };
  for (const [a, top, col] of [[-42, -68, "#2F6B4A"], [42, -60, "#A2452F"]]) { block(a - 8, top, 16, -top, Q); c.fillStyle = "rgba(25,18,40,.22)"; c.fillRect(a + 1, top, 7, -top); c.fillStyle = T; c.fillRect(a - 9.4, top - 2, 18.8, 3); shape(c, "M" + (a - 10.4) + " " + (top - 2) + "L" + a + " " + (top - 28) + "L" + (a + 10.4) + " " + (top - 2) + "Z", R1); shape(c, "M" + a + " " + (top - 28) + "L" + (a + 10.4) + " " + (top - 2) + "H" + (a + 2) + "Z", R2); if (snow) shape(c, "M" + (a - 10.4) + " " + (top - 2) + "L" + a + " " + (top - 28) + "L" + (a - 3) + " " + (top - 9) + "Q" + (a - 6) + " " + (top - 7) + " " + (a - 6) + " " + (top - 2) + "Z", W); flag(a, top - 28, 9, 9, col); win(a, top + 17, 5, 9, 1); win(a, top + 39, 5, 9, lit > 6); }
  block(-34, -86, 68, 86, P); c.fillStyle = "rgba(25,18,40,.16)"; c.fillRect(14, -86, 20, 86); c.fillStyle = B; for (const v of [-31, -49.5, -68]) c.fillRect(-34, v, 68, 1.5);
  shape(c, "M-26 -92L0 -118L26 -92Z", R1); shape(c, "M0 -118L26 -92H5Z", R2); if (snow) shape(c, "M-26 -92L0 -118L-3 -106Q-9 -104 -11 -98Q-17 -97 -18 -92Z", W); flag(0, -118, 11, 14, "#2F6B4A"); halo(c, 0, -101, 9, 0.5); disc(c, 0, -101, 3.6, "#FFD27A"); c.lineWidth = 0.9; c.strokeStyle = "#4A2D2C"; c.stroke();
  c.fillStyle = T; c.fillRect(-36.4, -88, 72.8, 3); for (let i = 0; i < 8; i++) { c.fillStyle = T; c.fillRect(-36.4 + i * 9.6, -93.4, 5.6, 6); if (snow) { c.fillStyle = W; c.fillRect(-36.8 + i * 9.6, -94.6, 6.4, 1.8); } }
  const order = [4, 1, 6, 8, 3, 2, 0, 5, 7]; order.forEach((n, i) => win([-18, 0, 18][n % 3], -34 - 18.5 * Math.floor(n / 3), 8.6, 12.4, i < lit)); for (const a of [-29.4, 29.4]) { shape(c, "M" + (a - 3) + " -82h6v24l-3 -3 -3 3Z", "#24583B"); shape(c, "M" + a + " -75l2 2.8-2 2.8-2-2.8Z", "#C9A24A"); }
  for (const a of [-23, 23]) win(a, -9, 9.6, 15, 1);
  // The gate stands open: warm light falls out onto the snow.
  shape(c, "M-11.4 0V-15A11.4 11.4 0 0 1 11.4 -15V0Z", T); const g = c.createLinearGradient(0, -24, 0, 0); g.addColorStop(0, "#C9762E"); g.addColorStop(1, "#FFDD92"); shape(c, "M-8.6 0V-15A8.6 8.6 0 0 1 8.6 -15V0Z", g); shape(c, "M-8.6 0V-15Q-8.4 -18.6 -6 -21V-1Z M8.6 0V-15Q8.4 -18.6 6 -21V-1Z", "#4A2A1C"); for (const a of [-15, 15]) { halo(c, a, -17, 9, 0.75); shape(c, "M" + (a - 1.5) + " -19h3v4h-3Z", "#FFE3A0", "#2A201C", 0.6); }
  if (cup) { c.save(); c.translate(24, 9); c.scale(0.8, 0.8); halo(c, 0, -9, 17, 0.5); shape(c, "M-6 -18h12q0 9 -4.6 10.6v3.4h2.6v4h-8v-4h2.6v-3.4q-4.6 -1.6 -4.6 -10.6Z", "#F2C14E", "#7A4E12"); shape(c, "M-6 -16q-5 .4 -1.6 6M6 -16q5 .4 1.6 6", null, "#F2C14E", 1.4); c.restore(); }
  c.restore();
}
function bezel(c, x, y, w, h, r) {
  c.save(); c.shadowColor = "rgba(0,0,0,.65)"; c.shadowBlur = 5; c.shadowOffsetY = 1.5; rr(c, x - 3.4, y - 3.4, w + 6.8, h + 6.8, r + 3.4); c.fillStyle = "#160C06"; c.fill(); c.restore();
  const br = c.createLinearGradient(x, y, x + w * 0.7, y + h); for (const [q, col] of [[0, "#FFF2C4"], [0.3, "#C99F49"], [0.6, "#8B6526"], [1, "#D8B565"]]) br.addColorStop(q, col); rr(c, x - 2.6, y - 2.6, w + 5.2, h + 5.2, r + 2.6); c.fillStyle = br; c.fill();
}
function hearth(c, f, d, o) {
  const [x, y, w, h] = f, tiny = w < 200, D = d.fire, low = y + h, cx = tiny ? x + w * 0.63 : x + w * 0.79, base = low - (tiny ? 21 : 25), s = tiny ? 0.5 : Math.min(1.08, (h - 34) / 122), hz = low - (tiny ? 34 : 44), snow = D.snow, land = snow ? "#8FA3BC" : "#3C4B45", X = u => x + w * u;
  bezel(c, x, y, w, h, 28); c.save(); rr(c, x, y, w, h, 28); c.clip(); c.seed(17); c.lineCap = "round";
  const sky = c.createLinearGradient(0, y, 0, hz); for (const [q, col] of D.dawn ? [[0, "#22365F"], [0.5, "#465A8A"], [0.8, "#A0788E"], [1, "#F0AE82"]] : [[0, "#0E1830"], [0.55, "#22335A"], [0.85, "#51496E"], [1, "#8A6070"]]) sky.addColorStop(q, col); c.fillStyle = sky; c.fillRect(x, y, w, h);
  const st = new Path2D(); for (let i = 0; i < w / (D.dawn ? 16 : 4); i++) { const a = x + c.random() * w, b = y + c.random() * (hz - y) * 0.75; st.moveTo(a, b); st.lineTo(a + 0.1, b); } ink(c, 1, "rgba(245,238,214,.5)", st);
  if (!tiny && !D.dawn) { const mx = X(0.6), my = y + 20; halo(c, mx, my, 40, 0.4, "250,240,205"); disc(c, mx, my, 7, "#F3E8C6"); }
  // Far hills, a dark wood, then the hill of the Keep.
  c.beginPath(); c.moveTo(x, hz + 6); c.lineTo(x, hz - 6); for (const [u, v] of [[0.12, -17], [0.24, -6], [0.36, -20], [0.5, -5], [0.62, -16], [0.8, -7], [1, -18]]) c.lineTo(X(u), hz + v * (tiny ? 0.6 : 1)); c.lineTo(x + w, hz + 6); c.fillStyle = "#3D4266"; c.fill();
  const wood = new Path2D(); for (let i = 0; i < w / 3; i++) { const a = x + c.random() * w, H = 5 + c.random() * 7; wood.moveTo(a - 2.4, hz + 6); wood.lineTo(a, hz - H + 4); wood.lineTo(a + 2.4, hz + 6); } c.fillStyle = "#24304A"; c.fill(wood); c.fillRect(x, hz + 3, w, 16);
  const hill = c.createLinearGradient(0, base - 6, 0, low); hill.addColorStop(0, mix(land, "#FFD9A0", 0.2)); hill.addColorStop(1, mix(land, "#1B2744", 0.38)); c.beginPath(); c.moveTo(x, hz + 10); c.quadraticCurveTo(X(0.3), hz + 13, cx - 54 * s, base - 1); c.quadraticCurveTo(cx, base - 5, cx + 56 * s, base - 1); c.lineTo(x + w, base + 4); c.lineTo(x + w, low); c.lineTo(x, low); c.closePath(); c.fillStyle = hill; c.fill();
  const spruce = (a, b, H) => { for (const [q, W] of [[0, 0.2], [0.28, 0.3], [0.56, 0.4]]) { const t = b - H + q * H; shape(c, "M" + a + " " + t + "l" + H * W + " " + H * 0.42 + "h" + -2 * H * W + "Z", mix("#26423C", "#101C28", q * 0.6)); if (snow) shape(c, "M" + a + " " + t + "l" + -H * W * 0.85 + " " + H * 0.36, null, "rgba(220,230,242,.65)", 1); } };
  if (!tiny) { spruce(X(0.045), low - 16, 26); spruce(X(0.1), low - 20, 18); spruce(X(0.945), base + 2, 30); spruce(X(0.985), base + 7, 38); spruce(X(0.6), base - 2, 19); } else { spruce(X(0.95), base + 4, 26); spruce(X(0.3), base - 3, 15); }
  halo(c, cx, base - 46 * s, 108 * s, 0.34 * D.heat, "255,170,90"); castle(c, cx, base, s, D.heat > 1 ? 9 : D.heat < 1 ? 4 : 7, snow, D.cup && !tiny);
  // The trail, with the light of the gate on it.
  const tx = tiny ? X(0.36) : X(0.5), t = new Path2D(); t.moveTo(cx - 8 * s, base); t.bezierCurveTo(cx - 8 * s, base + 12, tx + 30, low - 12, tx - 8, low + 4); t.lineTo(tx + 34, low + 4); t.bezierCurveTo(tx + 60, low - 10, cx + 8 * s, base + 12, cx + 8 * s, base); t.closePath(); const lg = c.createLinearGradient(cx, base, tx, low); lg.addColorStop(0, "#FFD992"); lg.addColorStop(0.5, "#D2A478"); lg.addColorStop(1, snow ? "#8C93A8" : "#6B6358"); c.fillStyle = lg; c.fill(t);
  halo(c, cx, base + 4, 34 * s, 0.4); guard(c, tiny ? X(0.27) : X(0.55), low - (tiny ? 17 : 20), tiny ? 1.12 : 1.42);
  if (snow) { const fl = new Path2D(); for (let i = 0; i < w / 5; i++) { const a = x + c.random() * w, b = y + c.random() * h; fl.moveTo(a, b); fl.lineTo(a + 0.1, b); } ink(c, 1.5, "rgba(255,255,255,.4)", fl); }
  // What the night brought.
  const L = x + 16, R = X(0.53), W = R - L, name = (n, pts, b, col) => { put(c, n, L, b, FUT(14, 600), CREAM, W - 40); put(c, pts, R, b + 1, DIN(21), col, 44, "right"); };
  if (tiny) { const m = x + w / 2; put(c, D.word, m, y + 21, FUT(13.5, 700), GLOW, 90, "center"); put(c, D.a, m - 8, y + 42, DIN(24), pale(d.colorA), 46, "right"); put(c, "–", m, y + 40, FUT(13, 600), CREAM, 12, "center"); put(c, D.b, m + 8, y + 42, DIN(24), pale(d.colorB), 46); put(c, D.line, D.cup ? m : x + 11, y + (D.cup ? 58 : 60), FUT(13, 700), "#FFFFFF", D.cup ? 100 : 62, D.cup ? "center" : "left"); }
  else { const g = o.gap; put(c, D.word, L, y + 25, FUT(14, 700), GLOW, 120); name(d.me, D.a, y + 25 + g, pale(d.colorA)); name(d.opp, D.b, y + 25 + g * 2, pale(d.colorB)); let b = y + 25 + g * 3; if (o.more && D.best) { put(c, D.best, L, b, FUT(13, 500), TAN, W); b += g; } put(c, D.line, L, b, FUT(D.cup ? 13.5 : 15, 700), "#FFFFFF", W * (D.cup ? 0.58 : 0.44)); if (d.a !== D.a || d.b !== D.b) put(c, (D.cup ? "" : "week ") + d.a + " – " + d.b, R, b, DIN(15), TAN, W * (D.cup ? 0.4 : 0.5), "right"); }
  c.restore();
}
// The bunk room of the Keep, in place of the river at night: each frog under the blanket of his team, and a guard on watch.
function bunks(c, x, y, w, h, d) {
  const crew = d.fire.crew, n = crew.length, flr = y + h - 30; bezel(c, x, y, w, h, 14); c.save(); rr(c, x, y, w, h, 14); c.clip(); c.seed(9); c.lineCap = "round";
  const wall = c.createLinearGradient(0, y, 0, flr); wall.addColorStop(0, "#4B4A5E"); wall.addColorStop(1, "#7A675F"); c.fillStyle = wall; c.fillRect(x, y, w, h); c.fillStyle = "#4A2C1A"; c.fillRect(x, y + 56, w, h); const sl = new Path2D(); for (let a = x + 4; a < x + w; a += 7) { sl.moveTo(a, y + 58); sl.lineTo(a, flr); } ink(c, 1.2, "rgba(20,9,4,.5)", sl); c.fillStyle = "#6E4428"; c.fillRect(x, y + 54, w, 3);
  c.fillStyle = "#553420"; c.fillRect(x, flr, w, 40); const pl = new Path2D(); for (let i = 0; i < 4; i++) { pl.moveTo(x, flr + 3 + i * i * 2.6); pl.lineTo(x + w, flr + 3 + i * i * 2.6); } ink(c, 0.7, "rgba(20,8,3,.6)", pl);
  // Two windows on the night.
  for (const [u, moon] of [[0.2, 1], [0.56, 0]]) { const a = x + w * u - 21, b = y + 9, g = c.createLinearGradient(0, b, 0, b + 34); g.addColorStop(0, "#101C36"); g.addColorStop(1, "#41527A"); shape(c, "M" + a + " " + (b + 36) + "v-20a21 16 0 0 1 42 0v20Z", g, "#2A160B", 3.4); c.fillStyle = "rgba(245,238,214,.7)"; for (const [p, q] of [[8, 14], [17, 7], [27, 19], [35, 13], [12, 25]]) c.fillRect(a + p, b + q, 1, 1); if (moon) { halo(c, a + 29, b + 13, 20, 0.45, "250,240,205"); disc(c, a + 29, b + 13, 4.6, "#F3E8C6"); } if (d.fire.snow) shape(c, "M" + (a + 2) + " " + (b + 34.4) + "q19 -6 38 0Z", "#DDE6F0"); shape(c, "M" + (a + 21) + " " + b + "v36M" + a + " " + (b + 20) + "h42", null, "#A8703F", 1.5); shape(c, "M" + (a - 3) + " " + (b + 38) + "h48", null, "#8A5A33", 2.6); }
  const room = w - 58, step = room / Math.max(n, 5), bw = Math.min(36, step - 6), x0 = x + 5 + (room - step * n) / 2;
  crew.forEach(([no, a, b, goalie], i) => {
    const m = x0 + step * (i + 0.5), top = y + 47, end = y + h - 8, l = m - bw / 2, col = mix(a, "#6A6048", 0.14), rim = mix(b, "#4A3A2A", 0.12);
    c.fillStyle = "rgba(12,5,2,.4)"; c.beginPath(); c.ellipse(m, end + 1, bw * 0.56, 3, 0, 0, 7); c.fill();
    shape(c, "M" + (l - 1.5) + " " + (top + 26) + "V" + (top + 3) + "Q" + m + " " + (top - 7) + " " + (l + bw + 1.5) + " " + (top + 3) + "V" + (top + 26) + "Z", "#8A5630", "#2A150A", 0.9); shape(c, "M" + (l + 2) + " " + (top + 5) + "Q" + m + " " + (top - 3) + " " + (l + bw - 2) + " " + (top + 5), null, "rgba(255,200,140,.35)", 1);
    rr(c, l + 2, top + 5, bw - 4, 16, 5); c.fillStyle = "#EFE6D2"; c.fill(); shape(c, "M" + (l + 5) + " " + (top + 18) + "q" + (bw / 2 - 5) + " 3 " + (bw - 10) + " 0", null, "rgba(120,96,70,.35)", 0.8);
    // Head, closed eyes, and a nightcap in the second color.
    c.save(); c.translate(m, top + 16); c.scale(1.12, 1.12); shape(c, "M-9 2Q-9 -6 0 -6Q9 -6 9 2Q7 6 0 6Q-7 6 -9 2Z", "#72844A", "#333F29"); for (const k of [-4.4, 4.4]) { disc(c, k, -4.4, 3, "#7C8C4E"); shape(c, "M" + (k - 2) + " -3.9q2 1.7 4 0", null, "#2D3326", 0.8); } shape(c, "M-3 1.4q3 1.8 6 0", null, "#2D3326", 0.7);
    const t = i % 2 ? -1 : 1; c.scale(t, 1); shape(c, "M-7 -6.2Q-4 -13.6 3 -13Q10 -12.4 12 -4.6Q8 -8.4 7 -6.2Q0 -8.6 -7 -6.2Z", rim, "rgba(30,20,14,.7)", 0.5); shape(c, "M-7.2 -6Q0 -8.4 7.2 -6", null, "#F1E9D8", 2.1); disc(c, 12, -3.6, 1.9, "#F1E9D8"); c.restore();
    // The blanket, with a turned down sheet, his number and a stripe.
    const v = top + 21.5; shape(c, "M" + (l - 1) + " " + (v + 2) + "Q" + m + " " + (v - 2.6) + " " + (l + bw + 1) + " " + (v + 2) + "L" + (l + bw + 2.4) + " " + end + "Q" + m + " " + (end + 2.4) + " " + (l - 2.4) + " " + end + "Z", col, "rgba(22,14,10,.7)", 0.7); shape(c, "M" + (l + bw * 0.72) + " " + (v + 1) + "L" + (l + bw + 1) + " " + (v + 2) + "L" + (l + bw + 2.4) + " " + end + "H" + (l + bw * 0.78) + "Z", "rgba(18,12,20,.2)"); shape(c, "M" + (l - 1) + " " + (v + 2.6) + "Q" + m + " " + (v - 2) + " " + (l + bw + 1) + " " + (v + 2.6), null, "#F1E9D8", 4.4); shape(c, "M" + (l - 1.8) + " " + (end - 5.4) + "Q" + m + " " + (end - 3) + " " + (l + bw + 1.8) + " " + (end - 5.4), null, rim, 2.4);
    if (no) { c.ornament = true; c.font = "800 15px system-ui"; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.lineJoin = "round"; c.lineWidth = 2.4; c.strokeStyle = "rgba(24,18,16,.8)"; c.strokeText(String(no), m, v + 21, bw - 8); c.fillStyle = "#F8F1DF"; c.fillText(String(no), m, v + 21, bw - 8); c.ornament = false; }
    if (i % 3 === 1) for (const [p, q, z] of [[bw * 0.3, -2, 4], [bw * 0.3 + 6, -9, 5.4]]) shape(c, "M" + (m + p) + " " + (top + q) + "h" + z + "l-" + z + " " + z + "h" + z, null, "#F1E4C8", 1.2);
  });
  guard(c, x + w - 32, y + h - 20, 1.5, 1);
  // The lantern warms the near end of the room, the far end lies in the dark.
  c.save(); c.globalCompositeOperation = "screen"; halo(c, x + w - 44, y + h - 14, 150, 0.34, "255,160,70"); c.restore(); const dk = c.createLinearGradient(x, 0, x + w, 0); dk.addColorStop(0, "rgba(12,16,40,.3)"); dk.addColorStop(0.7, "rgba(12,16,40,.06)"); dk.addColorStop(1, "rgba(12,16,40,0)"); c.fillStyle = dk; c.fillRect(x, y, w, h); c.restore();
}
const COZY = { small: {}, medium: { gap: 20 }, large: { gap: 22, more: 1 }, tall: { gap: 26, more: 1 } };
function nightCard(c, x, y, w, h, d) {
  card(c, x, y, w, h); put(c, d.title, x + 12, y + 20, FUT(14, 700), INK, w * 0.45);
  if (d.nights.length) { if (d.nights.some(n => n.pa + n.pb > 0)) put(c, d.note, x + w - 12, y + 19.5, FUT(11.5, 500), SOFT, w * 0.46, "right"); pegs(c, x + 10, y + 28, w - 20, h - 34, d); }
}
function playCard(c, x, y, w, h, d, n) {
  card(c, x, y, w, h); put(c, d.list, x + 12, y + 20, FUT(14, 700), INK, w * 0.5); if (d.week) put(c, d.week, x + w - 12, y + 20, FUT(13, 500), SOFT, 120, "right");
  if (d.plays.length) rows(c, x + 12, y + 26, w - 24, (h - 28) / n, paint(d).slice(0, n)); else {
    const pitch = (h - 28) / n, lines = new Path2D(); for (let i = 0; i < n; i++) { lines.moveTo(x + 12, y + 26 + pitch * i); lines.lineTo(x + w - 12, y + 26 + pitch * i); }
    c.strokeStyle = "rgba(60,48,30,.18)"; c.lineWidth = 0.6; c.stroke(lines); put(c, d.none, x + 12, y + 26 + pitch / 2 + 4.8, FUT(14, 500), SOFT, w - 24);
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
function tall(c, w, h, d) {
  walnut(c, w, h); if (d.fire) hearth(c, FACES.tall, d, COZY.tall); else if (d.drop) before(c, FACES.tall, d, HIGH); else rink(c, 14, 14, w - 28, 186, d, DEEP);
  if (!d.plays.length) return nightCard(c, 12, 212, w - 24, h - 224, d);
  if (d.fire?.crew?.length) bunks(c, 14, 214, w - 28, 122, d); else if (d.pond) pond(c, 14, 214, w - 28, 122, d); else nightCard(c, 12, 212, w - 24, 126, d); playCard(c, 12, 348, w - 24, h - 360, d, 5);
}
function broad(c, w, h, d) {
  const q = w / 2; walnut(c, w, h); if (d.fire) hearth(c, [12, 12, q - 20, 166], d, COZY.large); else if (d.drop) before(c, [12, 12, q - 20, 166], d, TOP); else rink(c, 14, 14, q - 24, 158, d, WIDE);
  if (!d.drop && !d.fire) for (const [x, t] of [[24, 0.6], [q / 2, 2.2], [q - 14, 1.3]]) screw(c, x, 183.5, t);
  nightCard(c, 12, 191, q - 20, h - 203, d); playCard(c, q + 8, 12, q - 20, h - 24, d, 9);
}
// Small: my name over my score at the left, theirs under their score at the right, and the game below.
function small(c, w, h, d) {
  if (d.fire) { walnut(c, w, h); hearth(c, FACES.small, d, COZY.small); return; }
  if (d.drop) {
    const X = w / 2; walnut(c, w, h); face(c, FACES.small);
    put(c, "puck drop", X, 44, FUT(13.5, 700), CREAM, 96, "center"); put(c, d.drop, X, 60, FUT(14, 700), GLOW, 96, "center");
    put(c, d.puck + (d.sub && " " + d.sub), X, 112, FUT(16, 700), "#FFFFFF", 100, "center"); put(c, d.a + " – " + d.b, X, 129, FUT(13.5, 600), TAN, 98, "center"); return;
  }
  walnut(c, w, h); const x = 11, y = 11, W = w - 22, H = h - 22, mid = x + W / 2, r = 25, ly = y + H - 31, t = Math.max(0, Math.min(1, d.win / 100));
  sheet(c, x, y, W, H, 27, () => {
    c.lineWidth = 2.4; c.strokeStyle = "rgba(194,59,53,.6)"; c.beginPath(); c.moveTo(mid, ly - r - 5); c.lineTo(mid, y + H); c.stroke();
    c.lineWidth = 1.3; c.strokeStyle = "rgba(47,99,166,.5)"; c.beginPath(); c.arc(mid, ly, r + 4, 0, 7); c.stroke();
  });
  goal(c, x + 14, ly, 1, 0.92, d.puck === "Lost"); goal(c, x + W - 14, ly, -1, 0.92, d.puck === "Won");
  const dim = (color, on) => (on ? color : mix(color, "#5C6A72", 0.45));
  put(c, d.me, x + 13, y + 20, FUT(14, 600), INK, W - 26); put(c, d.a, x + 13, y + 53, DIN(38), dim(d.colorA, d.ahead >= 0), W / 2 - 17);
  if (d.opp) { put(c, d.b, x + W - 13, y + 53, DIN(38), dim(d.colorB, d.ahead <= 0), W / 2 - 17, "right"); put(c, d.opp, x + W - 13, y + 69, FUT(14, 600), INK, W - 26, "right"); }
  const [px, py] = groove(c, x + 30, ly, x + W - 30, ly, t, d, 5.2); puck(c, px, py, r, d, 17, 13);
}
function front(c, frame, d) { if (d.drop) arc(c, FACES[frame], d); }
function places(frame, d) {
  if (d.drop) {
    const tall = frame === "tall"; if (tall) return rowsAt(frame, d, [{ name: "drop", index: 0, x: 40, y: 57, w: 262, h: 74 }, { name: "refresh", index: 0, x: 24, y: 54, w: 294, h: 80 }, { name: "app", index: 0, x: 24, y: 138, w: 294, h: 58 }, { name: "app", index: 1, x: 18, y: 216, w: 306, h: 118 }]);
    const big = frame !== "medium", out = [frame === "small" ? { name: "drop", index: 0, x: 28, y: 63, w: 106, h: 34 } : { name: "drop", index: 0, x: 40, y: big ? 52 : 47, w: 262, h: big ? 64 : 46 }];
    if (frame === "small") return [...out, { name: "refresh", index: 0, x: 24, y: 98, w: 114, h: 46 }];
    out.push({ name: "refresh", index: 0, x: 24, y: big ? 52 : 50, w: 294, h: big ? 66 : 48 }, { name: "app", index: 0, x: 24, y: big ? 122 : 102, w: 294, h: big ? 50 : 44 });
    if (frame !== "medium") rowsAt(frame, d, out); return out;
  }
  if (frame === "small") return [{ name: "refresh", index: 0, x: 18, y: 18, w: 126, h: 126 }];
  if (frame === "tall") return rowsAt(frame, d, [{ name: "app", index: 0, x: 18, y: 18, w: 306, h: 98 }, { name: "refresh", index: 0, x: 18, y: 118, w: 306, h: 80 }, { name: "app", index: 1, x: 18, y: 216, w: 306, h: 118 }]);
  const top = 18, lane = frame === "medium" ? 92 : 100, low = frame === "medium" ? 52 : 74, w = 306;
  const out = [{ name: "app", index: 0, x: 18, y: top, w, h: lane - top - 2 }, { name: "refresh", index: 0, x: 18, y: lane, w, h: low }];
  return rowsAt(frame, d, out);
}
function rowsAt(frame, d, out) {
  const n = frame === "large" ? 4 : frame === "tall" ? 5 : 0, y0 = frame === "large" ? 217 : 374, pitch = frame === "large" ? 32.25 : 33.2;
  for (let i = 0; i < Math.min(n, d.plays.length); i++) out.push({ name: "play", index: i, x: 18, y: y0 + pitch * i, w: 306, h: pitch });
  return out;
}

;return { GROUND, small, medium, large, tall, front, places, broad, arc };
  })();
  // The nearest frame, centered in this size. On a wider device a few points of ground show at its sides.
  const fit = (w, h) => {
    const [name, W, H] = w > 1.5 * h ? ["medium", 342, 162] : h > 1.3 * w ? ["tall", 342, 554] : w < 250 ? ["small", 162, 162] : ["large", 342, 358];
    const k = Math.min(w / W, h / H);
    return { name, W, H, k, left: (w - W * k) / 2, top: (h - H * k) / 2 };
  };
  return {
    GROUND: art.GROUND, broad: art.broad, arc: art.arc,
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
// From the end of the last game of this matchup until 9 in the morning the fire is on. After a won week it stays until the next puck drop.
const clock = (ctx, ms) => { const p = {}; for (const { type, value } of formatOf("en-US", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: ctx.timeZone }).formatToParts(ms)) p[type] = +value; return p.hour + p.minute / 60; };
const fireside = ctx => {
  const H = ctx.state.hearth, { me } = view(ctx), opp = H?.pairs.find(p => p.includes(me))?.find(n => n !== me); if (!opp) return null;
  const last = Math.max(...[me, opp].map(n => H.games[n]?.[0] ?? 0)) || H.end, end = last + NIGHT, h = clock(ctx, ctx.now), next = (ctx.state.proj?.drops ?? []).find(([a]) => a > end)?.[0] ?? Infinity;
  const won = H.day - mondayOf(H.day) === 6 && H.now[me] > H.now[opp], a = H.now[me] - (H.was[me] ?? 0), b = H.now[opp] - (H.was[opp] ?? 0);
  return last ? { H, me, opp, won, a, b, end, on: (a || b) && ctx.now >= end && ctx.now < next && (won || (ctx.now < end + 14 * HOUR && (h < 9 || h >= 17))) } : null;
};
// The 2 colors of each NHL team, from the app.
const TC={ANA:['#F47A38','#B09862'],BOS:['#FFB81C','#111111'],BUF:['#003087','#FFB81C'],CAR:['#CE1126','#111111'],CBJ:['#002654','#CE1126'],CGY:['#D2001C','#FAAF19'],CHI:['#CF0A2C','#111111'],COL:['#6F263D','#236192'],DAL:['#006847','#8F8F8C'],DET:['#CE1126','#7a0b18'],EDM:['#041E42','#FF4C00'],FLA:['#041E42','#C8102E'],LAK:['#111111','#A2AAAD'],MIN:['#154734','#A6192E'],MTL:['#AF1E2D','#192168'],NJD:['#CE1126','#111111'],NSH:['#FFB81C','#041E42'],NYI:['#00539B','#F47D30'],NYR:['#0038A8','#CE1126'],OTT:['#C52032','#111111'],PHI:['#F74902','#111111'],PIT:['#111111','#FCB514'],SEA:['#001628','#68A2B9'],SJS:['#006D75','#111111'],STL:['#002F87','#FCB514'],TBL:['#002868','#5a7fb8'],TOR:['#00205B','#4a6aa5'],UTA:['#6CACE4','#111111'],VAN:['#00205B','#00843D'],VGK:['#B4975A','#333F42'],WPG:['#041E42','#004C97'],WSH:['#041E42','#C8102E']};
// The river through the window: the light of the hour, the snow on the ground in Minneapolis, and who plays.
function scene(ctx, list, ice) {
  const hour = +formatOf("en-US", { hour: "numeric", hourCycle: "h23", timeZone: ctx.timeZone }).format(ctx.state.at), sky = ctx.state.sky ?? {}, code = sky.code ?? 0;
  const goalie = list.find(g => g[7]), rest = list.filter(g => g !== goalie).slice(0, goalie ? 6 : 7);
  return { ice, g: sky.g ?? 0, k: hour < 6 || hour >= 19 ? "night" : hour < 8 ? "dawn" : hour >= 17 ? "dusk" : "day", fall: (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : code >= 51 && code <= 82 ? "rain" : "", frogs: (goalie ? [goalie, ...rest] : rest).map(g => [g[5], ...(TC[g[6]] ?? ["#4A5A66", "#1D2B33"]), g[7]]) };
}
// My players on the day of the next puck drop or of the games that are on: the list of the tallest and the widest size.
function onIce(ctx, d) {
  const p = ctx.state.proj, slot = (p.drops ?? []).find(([a, b]) => ctx.now < b + NIGHT); if (!slot) return null;
  const n = dayOf(slot[0], ctx.timeZone), list = p.guys?.[n]?.[d.me] ?? []; if (!list.length) return null;
  const at = formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }), today = n === dayOf(ctx.now, ctx.timeZone);
  return { raw: list, list: today ? "Playing today" : "Playing " + sayDay(n, ctx.locale, { weekday: "long" }), week: d.week.startsWith("Week") ? "projected" : d.week,
    plays: list.map(([name, , foe, start, points, no]) => ({ mine: true, name, day: foe, where: foe + " " + at.format(start), points: say(points), no })), ids: list.map(g => g[1]) };
}
// Where a time stands on a 12 hour dial, in radians from the top.
const turnOf = (ctx, ms) => (clock(ctx, ms) % 12) / 12 * 2 * Math.PI;
const left = ctx => ({ timerInterval: [ctx.now, nextDrop(ctx)], countsDown: true });
// The next puck drop for the Lock Screen: none while the fire is on, so that no countdown runs at bedtime.
const wakeAt = ctx => { const f = fireside(ctx); return f?.on && (!f.won || view(ctx).over) ? 0 : nextDrop(ctx); };
// Lock Screen: iOS takes all color away, so the clock and the rink are there as line and shade alone.
// A long team name gives its longest word.
const tag = name => { const w = name.length <= 10 ? name : name.split(" ").sort((a, b) => b.length - a.length)[0]; return w[0].toUpperCase() + w.slice(1, 11); };
const one = (s, font, weight, o = {}) => Text(s, { font, weight, lineLimit: 1, monospacedDigit: true, ...o });
const ring = (from, to, width, o = {}) => Path({ d: [["A", 0.5, 0.5, 0.46, from, to]], stroke: "#FFFFFF", lineWidth: width, lineCap: "round", width: 58, height: 58, ...o });
const LOCK = {
  circular(ctx) {
    const v = view(ctx); if (v.wait) return Icon("hockey", { font: 28, label: "Hockey matchup" });
    const drop = wakeAt(ctx);
    if (!drop) return ZStack({ width: 58, height: 58, label: v.over ? v.verdict : "Win prob " + v.win + "%" }, ring(-90, 269.9, 5, { opacity: 0.25 }), ring(-90, -90 + 359.9 * Math.max(0.01, v.share), 5), VStack({ spacing: 0 }, one(v.over ? v.brief : v.win + "%", v.over ? 15 : 17, "bold", { minScale: 0.7 }), one("win", 11, "semibold", { hidden: v.over })));
    const ticks = [...Array(12).keys()].flatMap(i => { const a = i / 6 * Math.PI, u = Math.sin(a), w = -Math.cos(a); return [["M", 0.5 + u * 0.49, 0.5 + w * 0.49], ["L", 0.5 + u * 0.44, 0.5 + w * 0.44]]; });
    const a = turnOf(ctx, ctx.now) * 180 / Math.PI - 90, span = Math.min(359, (drop - ctx.now) / HOUR * 30), end = (a + span) * Math.PI / 180;
    return ZStack({ width: 58, height: 58, align: "topLeading" }, Path({ d: ticks, stroke: "#FFFFFF", lineWidth: 1.5, opacity: 0.5, width: 58, height: 58 }),
      Path({ d: [["A", 0.5, 0.5, 0.385, a, a + span]], stroke: "#FFFFFF", lineWidth: 3, lineCap: "round", width: 58, height: 58 }), Circle({ fill: "#FFFFFF", width: 7, height: 7, offset: { x: 25.5 + Math.cos(end) * 22.3, y: 25.5 + Math.sin(end) * 22.3 } }),
      VStack({ spacing: 0, width: 58, height: 58, offset: { x: 0, y: 3 } }, Text(left(ctx), { font: 12, weight: "bold", monospacedDigit: true, lineLimit: 1, minScale: 0.6, width: 42, textAlign: "center" }), one(v.over ? v.brief : v.win + "%", 11, "semibold", { opacity: 0.75 })));
  },
  rectangular(ctx) {
    const v = view(ctx); if (v.wait) return VStack({ align: "leading", spacing: 0, ...LEFT }, one("Hockey matchup", 15, "semibold"), one(v.wait, 15, "regular"));
    const drop = wakeAt(ctx), W = 148;
    if (drop) return VStack({ align: "leading", spacing: 0, ...LEFT },
      HStack({ spacing: 4, width: W }, one("Puck drop", 13, "semibold", LEFT), one(formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(drop), 13, "semibold")),
      Text(left(ctx), { font: 26, weight: "bold", monospacedDigit: true, lineLimit: 1, minScale: 0.7, width: W, height: 27, frameAlign: "leading", textAlign: "leading" }),
      HStack({ spacing: 4, width: W }, one(v.over ? v.verdict : v.win + "% win", 13, "semibold", LEFT), one(say(v.a) + " – " + say(v.b), 13, "regular", { minScale: 0.8 })));
    // The rink: a net at each end, and the puck as near to theirs as the win prob says.
    const at = 9 + v.share * (W - 18), net = turn => Path({ d: turn ? [["M", 0, 0], ["L", 1, 0], ["L", 1, 1], ["L", 0, 1]] : [["M", 1, 0], ["L", 0, 0], ["L", 0, 1], ["L", 1, 1]], stroke: "#FFFFFF", lineWidth: 1.5, width: 5, height: 12, offset: { x: turn ? W - 6 : 1, y: 1 } });
    return VStack({ align: "leading", spacing: 2, ...LEFT },
      HStack({ spacing: 6, width: W }, one(tag(v.me), 13, "semibold", LEFT), one(tag(v.opp), 13, "regular", { opacity: 0.8 })),
      HStack({ spacing: 4, width: W }, one(say(v.a), 18, "bold", { fixedSize: true }), one(v.over ? v.brief : v.win + "%", 13, "semibold", { maxWidth: "infinity", opacity: 0.8 }), one(say(v.b), 18, "semibold", { fixedSize: true, opacity: 0.8 })),
      ZStack({ align: "topLeading", frameAlign: "topLeading", width: W, height: 14, label: v.verdict }, net(false), net(true), Capsule({ fill: "#FFFFFF", opacity: 0.3, width: W - 14, height: 4, offset: { x: 7, y: 5 } }), Capsule({ fill: "#FFFFFF", width: Math.max(4, at - 7), height: 4, offset: { x: 7, y: 5 } }), Circle({ fill: "#FFFFFF", width: 14, height: 14, offset: { x: Math.max(6, Math.min(W - 20, at - 7)), y: 0 } })));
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
      if (tot(last) !== tot(was)) s.hearth = { day: N, cur: +live.cur, pairs: live.matchups.map(p => p.map(x => x.trim())), now: last, was, games: of(games) ? games : H.games ?? {}, crew: proj.guys?.[N] ?? H.crew, stars: nightOf(live.ts, zone) === N && of(stars) ? stars : H.stars ?? {}, end: proj.drops.find(([a]) => dayOf(a, zone) === N)?.[1] ?? H.end ?? 0 };
    }
    s.proj = proj; s.at = ctx.now;
    const drop = nextDrop(ctx);
    storage.set("calm", drop ? drop - 20 * 60000 : proj.drops.some(([a, b]) => ctx.now >= a && ctx.now < b + NIGHT) ? 0 : ctx.now + 6 * HOUR);
  },
  // The arc moves every 10 minutes. At the first puck drop the clock gives way to the rink, and it comes back when the night is over.
  timeline(ctx) {
    const next = (ctx.state.proj?.drops ?? []).flatMap(([a, b]) => [a, b + NIGHT]).find(at => at > ctx.now), fs = fireside(ctx), up = !fs?.on ? 0 : ctx.now + ((33 - clock(ctx, ctx.now)) % 24) * HOUR + 60000, steps = nextDrop(ctx) && !up ? [10, 20, 30, 40].map(m => ctx.now + m * 60000).filter(at => at < next) : [];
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
    const drop = nextDrop(ctx), all = facts(ctx), wide = ctx.family === "extraWide", day = (wide || ctx.family === "extraLarge") && all.opp ? onIce(ctx, all) : null, { raw, ...more } = day ?? {}, { ids, ...rest } = { ...all, ...(drop || !all.plays.length ? more : null), pond: raw && !wide ? scene(ctx, raw, !drop) : null };
    // Before the first puck drop it is a clock, during the games it is the rink.
    const f = rest.opp ? fireside(ctx) : null, fire = f?.on ? {} : null;
    if (fire) {
      const eve = Math.abs(clock(ctx, ctx.now) - 11) < 6 ? "last night" : "tonight", { H, me, opp, won, a, b } = f, top = [me, opp].flatMap(t => (H.stars[t] ?? []).map(x => ({ mine: t === me, name: x[0], day: "", points: say(x[1]) }))).sort((x, y) => y.points - x.points).slice(0, 8), best = top.find(x => x.mine), want = H.games[me]?.[1] ?? 0;
      const flat = Object.values(ctx.state.proj?.guys ?? {}).flatMap(g => Object.values(g).flat()), who = n => flat.find(g => g[0] === n), tuck = H.crew?.[me] ?? Object.values(ctx.state.proj?.guys ?? {}).map(g => g[me] ?? []).sort((x, y) => y.length - x.length)[0] ?? [], rec = ctx.state.proj?.rec?.[me], w = rec && rec[0] + rec[1] + rec[2] < H.cur ? rec[0] + 1 : rec?.[0];
      Object.assign(rest, { opp, a: say(H.now[me]), b: say(H.now[opp]), colorB: colorOf(opp), ahead: Math.sign(H.now[me] - H.now[opp]), list: "Top performers", week: won ? "Sunday" : eve, plays: top }, won && { puck: "Won", sub: "" });
      if (top.length) ids.splice(0, 99, ...top.map(x => who(x.name)?.[1] || ctx.state.week.plays.find(p => p[4] === x.name)?.[3] || 0));
      const heat = won || (want > 3 && a >= want * 1.2) ? 1.18 : want > 3 && a <= want * 0.7 ? 0.6 : 1;
      Object.assign(fire, { a: say(a), b: say(b), heat, cup: won ? 1 : 0, word: won ? "Sunday" : heat > 1 ? "big night" : heat < 1 ? "quiet night" : eve, line: won ? "Week won" + (rec ? " · " + w + "–" + rec[1] + (rec[2] ? "–" + rec[2] : "") : "") : rest.puck + (rest.sub && " " + rest.sub), best: best ? best.name.split(" ").slice(1).join(" ") + " led with " + best.points : "", snow: (ctx.state.sky?.g ?? 0) > 0 ? 1 : 0, dawn: eve === "last night", crew: tuck.slice(0, 7).map(g => [g[5], ...(TC[g[6]] ?? ["#4A5A66", "#1D2B33"]), g[7]]) });
    }
    const soon = drop && rest.opp && !fire, d = { ...rest, fire, drop: soon ? formatOf(ctx.locale, { hour: "numeric", minute: "2-digit", timeZone: ctx.timeZone }).format(drop) : "", other: { Won: "Lost", Lost: "Won" }[rest.puck] ?? rest.puck };
    const hand = soon ? { drop: d.drop, from: turnOf(ctx, ctx.now), span: Math.min(0.999, (drop - ctx.now) / HOUR / 12) * 2 * Math.PI } : null;
    const half = ctx.width / 2, spots = wide ? [...(soon ? [{ name: "drop", x: 40, y: 52, width: half - 76, height: 64 }, { name: "refresh", x: 24, y: 52, width: half - 44, height: 66 }, { name: "app", x: 24, y: 122, width: half - 44, height: 50 }] : [{ name: "app", x: 18, y: 18, width: half - 36, height: 78 }, { name: "refresh", x: 18, y: 98, width: half - 36, height: 72 }]), ...d.plays.map((p, index) => ({ name: "play", index, x: half + 14, y: 38 + index * 34, width: half - 32, height: 34 }))]
      : places(ctx, d).map(p => ({ ...p, x: p.offset.x, y: p.offset.y }));
    return ZStack({ align: "topLeading", fullBleed: true, containerBackground: GROUND },
      Canvas({ key: JSON.stringify(d), label: soon ? "Puck drop at " + d.drop + ". " + spoken(d) : fire ? "Tonight " + fire.a + " to " + fire.b + ". " + spoken(d) : spoken(d), id: soon ? "clock" : fire ? "fire" : "ice", transition: "opacity" }, (c, w, h) => (wide ? broad(c, w, h, d) : picture(c, w, h, d))),
      hand && Canvas({ label: "" }, (c, w, h) => (wide ? arc(c, [12, 12, half - 20, 166], hand) : front(c, w, h, hand))),
      spots.filter(p => p.name === "drop").map(({ x, y, width, height }) => Text({ timerInterval: [ctx.now, drop], countsDown: true }, { font: { small: 27, medium: 43, extraLarge: 58 }[ctx.family] ?? 54, weight: "bold", color: "#FFFFFF", monospacedDigit: true, lineLimit: 1, minScale: 0.6, width, height, frameAlign: "center", textAlign: "center", offset: { x, y } })),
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
