// bigM Lab: interactive particle hero (home page only)
//
// The pyramid, website, rocket and neural network are all made of particles.
//   Neural network - explodes; the shockwave shatters the pyramid and the debris
//                    gathers into a large 3D network with signals running through it
//   Rocket         - flies a lap around the whole screen, trailing smoke, and lands
//   Website        - opens a small window that shows a website being made
//
// How it is built:
//   1. Shapes     - each shape is a list of parts that hand out points
//   2. Simulation - every particle has a position, a speed and a target
//   3. Drawing    - WebGL draws glowing points and speed streaks
//   4. Rocket flight and 5. Website maker - the two effects outside the particle canvas
// Without WebGL the page simply keeps the static logo.

(() => {
  const hero = document.querySelector(".hero");
  const orbit = document.querySelector(".orbit");
  if (!hero || !orbit) return;

  const canvas = document.createElement("canvas");
  canvas.className = "hero-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
  if (!gl) return;

  const TAU = Math.PI * 2;
  const GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const rand = Math.random;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;

  /* ================= 1. Shapes =================
     Units: about -1..1, y points down, z points at the viewer.
     A point is [x, y, z, tone, alpha, kind, u, v]
       tone  0 = white, 1 = blue
       kind  0 = plain, 1 = lights up when the signal passes v (width u), 2 = flame */

  const STRIDE = 8;
  const point = (p, o, f) => [p[0], p[1], p[2], o.tone || 0, o.alpha ?? 1, o.kind || 0, o.u || 0,
    typeof o.v === "function" ? o.v(f, p) : o.v || 0];

  // Evenly spaced points along a line through pts
  const path = (pts, density, o = {}) => {
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(...pts[i].map((c, k) => c - pts[i - 1][k])));
    const total = at[at.length - 1];
    return { w: total * density, get: (i, n) => {
      const f = (i + 0.5) / n, s = f * total;
      let k = 1;
      while (k < at.length - 1 && at[k] < s) k++;
      const t = (s - at[k - 1]) / (at[k] - at[k - 1] || 1);
      return point(pts[k].map((c, j) => mix(pts[k - 1][j], c, t)), o, f);
    } };
  };

  // Filled parallelogram: corner a, sides b and c (tri = only half of it)
  const fill = (a, b, c, density, o = {}, tri = false) => {
    const area = Math.hypot(...b) * Math.hypot(...c) * (tri ? 0.5 : 1);
    return { w: area * density, get: (i) => {
      let s = (0.5 + i * 0.7548776662) % 1, t = (0.5 + i * 0.5698402910) % 1;
      if (tri && s + t > 1) { s = 1 - s; t = 1 - t; }
      return point(a.map((v, k) => v + b[k] * s + c[k] * t), o, s);
    } };
  };

  const ball = (c, r, w, o = {}) => ({ w, get: (i, n) => {
    const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * GOLDEN;
    return point([c[0] + r * q * Math.cos(a), c[1] + r * y, c[2] + r * q * Math.sin(a)], o, 0);
  } });

  const roundRect = (x0, y0, x1, y1, r, z) => {
    const pts = [];
    [[x1 - r, y0 + r, -1], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 1], [x0 + r, y0 + r, 2]].forEach(([cx, cy, q]) => {
      for (let i = 0; i <= 6; i++) { const a = (q + i / 6) * Math.PI / 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); }
    });
    pts.push(pts[0]);
    return pts;
  };

  // Turn parts into n points, in random order so debris never lands back in rows
  const build = (n, parts) => {
    const sum = parts.reduce((s, p) => s + p.w, 0);
    const pts = [];
    let used = 0, run = 0;
    parts.forEach((p) => {
      run += p.w;
      const count = Math.round((run / sum) * n) - used;
      used += count;
      for (let i = 0; i < count; i++) pts.push(p.get(i, count));
    });
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
    return Float32Array.from(pts.flat());
  };

  // The logo: two faces meeting at a front edge, same proportions as icon.svg
  const pyramid = () => {
    const face = (dir, tone) => {
      const top = [0.046 * dir, -0.92, 0.1], low = [0.046 * dir, 0.92, 0.42], out = [1.04 * dir, 0.53, -0.38];
      const side = (a, b) => b.map((v, k) => v - a[k]);
      return [fill(top, side(top, low), side(top, out), 60, { tone, alpha: 0.95 }, true),
        path([top, out, low, top], 16, { tone })];
    };
    return [...face(-1, 0), ...face(1, 1)];
  };

  // layers = nodes per layer; depth pushes nodes towards and away from the viewer
  const network = (layers, { depth = 0, gap, r, nodeW, link = 0.5 }) => {
    const L = layers.length, parts = [];
    const nodes = layers.map((m, l) => Array.from({ length: m }, (_, j) =>
      [-1 + (2 * l) / (L - 1), (j - (m - 1) / 2) * gap, Math.sin(j * 2.3 + l * 1.7) * depth]));
    nodes.forEach((layer, l) => layer.forEach((a) => {
      const inner = l > 0 && l < L - 1;
      parts.push(ball(a, r, nodeW, { tone: inner ? 1 : 0, kind: 1, u: 0.06, v: l / L }));
      (nodes[l + 1] || []).forEach((b) => {
        const jitter = (rand() - 0.5) * 0.05;
        parts.push(path([a, b], 1, { tone: 0.5, alpha: link, kind: 1, u: 0.028, v: (f) => (l + f) / L + jitter }));
      });
    }));
    return parts;
  };

  const scan = (_, p) => (p[1] + 0.8) * 0.5;      // a light that sweeps down the page
  const sideX = (x) => [x, 0, 0], sideY = (y) => [0, y, 0];

  const browserSmall = () => {
    const o = { kind: 1, u: 0.05, v: scan }, blue = { ...o, tone: 1 };
    return [path(roundRect(-1, -0.78, 1, 0.78, 0.18, 0), 3.4, o), path([[-1, -0.42, 0], [1, -0.42, 0]], 2.6, o),
      ...[-0.78, -0.6, -0.42].map((x) => ball([x, -0.6, 0], 0.045, 0.7, blue)),
      fill([-0.68, -0.18, 0], sideX(0.85), sideY(0.14), 36, o), fill([-0.68, 0.1, 0], sideX(1.3), sideY(0.08), 36, o),
      fill([-0.68, 0.34, 0], sideX(0.62), sideY(0.22), 50, blue)];
  };

  // Width of the rocket's body at height y
  const hull = (y) => { const s = (y + 1) / 1.42; return 0.37 * Math.pow(Math.sin(Math.min(1, s * 1.3) * Math.PI / 2), 0.85) * (1 - 0.25 * Math.max(0, s - 0.6) / 0.4); };

  const rocket = (flameShare) => {
    const body = { w: 40, get: (i, n) => {
      const y = -1 + 1.42 * Math.pow((i + 0.5) / n, 0.8), a = i * GOLDEN, r = hull(y);
      return point([Math.cos(a) * r, y, Math.sin(a) * r], { tone: y < -0.72 || (y > 0.3 && y < 0.36) ? 1 : 0, alpha: 0.85 });
    } };
    const circle = (y, r, z, flat) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return flat ? [Math.cos(a) * r, y, Math.sin(a) * r] : [Math.cos(a) * r, y + Math.sin(a) * r, z]; });
    const fin = (a) => { const d = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
      const p = d(0.32, -0.02), q = d(0.7, 0.42), s = d(0.66, 0.62), t = d(0.28, 0.4);
      const tri = (A, B, C) => fill(A, B.map((v, k) => v - A[k]), C.map((v, k) => v - A[k]), 26, { tone: 1 }, true);
      return [tri(p, q, t), tri(q, s, t), path([p, q, s, t], 3, { tone: 1 })]; };
    const front = hull(-0.36) + 0.02;
    const parts = [body, ...fin(0), ...fin(Math.PI), ...fin(Math.PI / 2), path(circle(0.46, 0.18, 0, true), 3, {}),
      path(circle(-0.36, 0.15, front), 6, { tone: 1 }), path(circle(-0.36, 0.09, front), 5, { tone: 1 })];
    const w = parts.reduce((s, p) => s + p.w, 0);
    return [...parts, { w: (w * flameShare) / (1 - flameShare), get: () => point([0, 0.5, 0], { tone: 1, kind: 2 }) }];
  };

  /* ================= 2. Simulation ================= */

  const small = orbit.clientWidth < 440;
  const COUNT = small ? [1800, 700, 800, 1000] : [2800, 1050, 1150, 1600];   // pyramid, web, rocket, network
  const WEB = 1, ROCKET = 2, NETWORK = 3;                       // particle groups; 0 is the pyramid
  const N = COUNT.reduce((a, b) => a + b);
  const START = COUNT.map((_, g) => COUNT.slice(0, g).reduce((a, b) => a + b, 0));
  const group = new Uint8Array(N);
  COUNT.forEach((n, g) => group.fill(g, START[g], START[g] + n));

  // forms[0] = everything at home; forms[1] = the big network, made from pyramid + network particles
  const forms = [new Float32Array(N * STRIDE), new Float32Array(N * STRIDE)];
  [pyramid(), browserSmall(), rocket(0.16), network([3, 4, 2], { gap: 0.52, r: 0.13, nodeW: 2.6 })]
    .forEach((parts, g) => forms[0].set(build(COUNT[g], parts), START[g] * STRIDE));
  const big = build(COUNT[0] + COUNT[NETWORK], network([4, 6, 6, 3], { depth: 0.42, gap: 0.36, r: 0.09, nodeW: 3.4, link: 0.75 }));
  forms[1].set(big.subarray(0, COUNT[0] * STRIDE), 0);
  forms[1].set(big.subarray(COUNT[0] * STRIDE), START[NETWORK] * STRIDE);

  const f32 = () => new Float32Array(N);
  const X = f32(), Y = f32(), Z = f32(), VX = f32(), VY = f32(), VZ = f32();
  const tone = f32(), alpha = f32(), size = f32(), heat = f32();
  const releaseAt = f32().fill(Infinity), gatherAt = f32();       // when it breaks loose / heads for its target
  const fromX = f32(), fromY = f32(), power = f32();
  const form = new Uint8Array(N), nextForm = new Uint8Array(N);
  const r1 = f32().map(rand), r2 = f32().map(rand), r3 = f32().map(rand);

  const box = { w: 1, h: 1, cx: 0, cy: 0, S: 500, dpr: 1 };        // canvas size, orbit centre, orbit width
  const buttons = [null, ...["web", "rocket", "network"].map((k) => orbit.querySelector(`[data-icon="${k}"]`))];
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let T = 0, turn = 0, spin = 1, open = 0;       // clock, orbit angle, orbit speed, 0..1 while a big form shows
  let active = false, formedAt = 0, leaveAt = 0, flying = false, touched = false, hintAt = 5, hintNext = 3;
  let hover = 0, lookX = 0, lookY = 0;
  const pointer = { x: 0, y: 0, on: false }, wake = { x: 0, y: 0, on: false };   // wake = the rocket flying past
  const shocks = [], flashes = [];

  // refs[0..3] = where each icon floats, refs[4] = the big form in the middle
  const refs = Array.from({ length: 5 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, s: 1, grow: 1, cy: 1, sy: 0, cp: 1, sp: 0, cr: 1, sr: 0 }));
  const place = (r, x, y, s, yaw, pitch, roll, dt) => {
    r.vx = dt ? (x - r.x) / dt : 0; r.vy = dt ? (y - r.y) / dt : 0;
    r.x = x; r.y = y; r.s = s;
    r.cy = Math.cos(yaw); r.sy = Math.sin(yaw); r.cp = Math.cos(pitch); r.sp = Math.sin(pitch); r.cr = Math.cos(roll); r.sr = Math.sin(roll);
  };

  const LEAN = 0.35;                              // how far the parked rocket tilts
  const placeAll = (dt) => {
    const { cx, cy, S } = box;
    place(refs[0], cx, cy, S * 0.15, Math.sin(T * 0.5) * 0.3 + lookX * 0.5, lookY * 0.25, 0, dt);
    [40, 160, 280].forEach((deg, i) => {
      const g = i + 1, r = refs[g], a = turn + (deg * Math.PI) / 180, R = S * mix(0.35, 0.44, open);
      r.grow += ((hover === g ? 1.25 : 1) - r.grow) * Math.min(1, dt * 9);
      place(r, cx + Math.sin(a) * R, cy - Math.cos(a) * R, S * (small ? 0.092 : 0.086) * r.grow * mix(1, 0.85, open),
        Math.sin(T * 0.9 + g * 2) * 0.4, 0, g === ROCKET ? LEAN : 0, dt);
      if (buttons[g]) buttons[g].style.transform = `translate(${(r.x - cx).toFixed(1)}px, ${(r.y - cy).toFixed(1)}px)`;
    });
    place(refs[4], cx, cy, S * 0.305, Math.sin(T * 0.55) * 0.5 + lookX * 0.7, -0.12 + lookY * 0.45, 0, dt);
  };

  // Where particle i wants to be right now -> out[x, y, z, tone, alpha, glow, isFlame]
  const out = new Float32Array(7);
  const target = (i) => {
    const f = form[i], d = forms[f], o = i * STRIDE, r = refs[f ? 4 : group[i]];
    let x = d[o], y = d[o + 1], z = d[o + 2], c = d[o + 3], a = d[o + 4], glow = 0;
    const kind = d[o + 5];
    if (kind === 1) {
      const wave = (T / (f ? 2.4 : 3.6)) % 1, q = (wave - d[o + 7]) / d[o + 6];
      glow = Math.exp(-q * q);
      a = Math.min(1, a + glow); c *= 1 - glow * 0.7;
    } else if (kind === 2) {
      const life = (r1[i] + T * (1.1 + r2[i] * 0.8)) % 1, w = (0.15 * (1 - life) + 0.03) * Math.sqrt(r3[i]), an = r2[i] * 97;
      x = Math.cos(an) * w; z = Math.sin(an) * w; y = 0.48 + life * 0.62;
      a = (1 - life) * 0.95; c = life * 1.4 > 1 ? 1 : life * 1.4; glow = 0.5 * (1 - life);
    }
    let zz = z * r.cy - x * r.sy; x = x * r.cy + z * r.sy;          // yaw
    const yy = y * r.cp - zz * r.sp; zz = y * r.sp + zz * r.cp;     // pitch
    out[0] = r.x + (x * r.cr - yy * r.sr) * r.s;                    // lean
    out[1] = r.y + (x * r.sr + yy * r.cr) * r.s;
    out[2] = zz * r.s;
    out[3] = c;
    out[4] = a * clamp(0.72 + zz * 0.45, 0.3, 1);                   // further away = dimmer
    out[5] = glow + (r.grow - 1) * 0.8;
    out[6] = kind === 2 ? 1 : 0;
    return r;
  };

  const shock = (x, y, strength) => {
    shocks.push({ x, y, r: 0, v: 1250, strength });
    flashes.push({ x, y, t: 0 });
  };

  // Blow particles a..b loose; they gather again as shape `to`
  const blast = (a, b, x, y, to, force, wait) => {
    for (let i = a; i < b; i++) {
      releaseAt[i] = T + Math.hypot(X[i] - x, Y[i] - y) / 1100 + r1[i] * 0.04;
      gatherAt[i] = T + wait + rand() * 0.55;
      fromX[i] = x; fromY[i] = y; power[i] = force; nextForm[i] = to;
    }
  };
  const blastGroup = (g, ...rest) => blast(START[g], START[g] + COUNT[g], ...rest);

  const land = () => {                                               // put the rocket's particles back in its parking spot
    flying = wake.on = false;
    for (let i = START[ROCKET]; i < START[ROCKET] + COUNT[ROCKET]; i++) {
      target(i);
      X[i] = out[0]; Y[i] = out[1]; Z[i] = out[2]; VX[i] = VY[i] = VZ[i] = 0; alpha[i] = out[4]; heat[i] = 0.8;
    }
  };

  const tap = (g) => {
    if (g === NETWORK) { active ? leaveOrShake() : explode(); return; }
    if (g === ROCKET) { fly(); return; }
    if (active) leave();
    make();
  };

  const explode = () => {
    if (still.matches) { settle(true); return; }
    const { x, y } = refs[NETWORK];
    closeMaker();
    shock(x, y, 1);
    blastGroup(NETWORK, x, y, 1, 1.05, 0.8);
    blastGroup(0, x, y, 1, 0.9, 0.9);
    active = true; formedAt = T + 1.7; leaveAt = T + 8.5;
  };

  const leave = () => {
    if (!active) return;
    if (still.matches) { settle(false); return; }
    active = false;
    shock(box.cx, box.cy, 0.8);
    [0, NETWORK].forEach((g) => blastGroup(g, box.cx, box.cy, 0, 0.75, 0.9));
  };

  const leaveOrShake = () => { if (still.matches || T > formedAt) leave(); else shock(box.cx, box.cy, 1); };

  const step = (dt) => {
    T += dt;
    const { cx, cy, S } = box, ease = Math.min(1, dt * 4);
    open += ((active ? 1 : 0) - open) * Math.min(1, dt * 3);
    spin += ((hover || flying ? 0 : 1) - spin) * ease;
    turn += (dt * spin * TAU) / 60;
    const reach = Math.max(S, 400);
    lookX += ((pointer.on ? clamp((pointer.x - cx) / reach, -1, 1) : 0) - lookX) * ease;
    lookY += ((pointer.on ? clamp((pointer.y - cy) / reach, -1, 1) : 0) - lookY) * ease;
    placeAll(dt);

    if (active && T > leaveAt) leave();
    if (!touched && T > hintAt) {                          // until the first tap: icons pop a little, in turn
      for (let i = START[hintNext]; i < START[hintNext] + COUNT[hintNext]; i++) {
        const r = refs[hintNext], dx = X[i] - r.x, dy = Y[i] - r.y;
        VX[i] += dx * 9; VY[i] += dy * 9; heat[i] = 0.7;
      }
      hintAt = T + 3.5; hintNext = (hintNext % 3) + 1;
    }

    for (let s = shocks.length - 1; s >= 0; s--) {
      const w = shocks[s];
      w.from = w.r; w.r += w.v * dt; w.v *= Math.exp(-1.1 * dt);
      if (w.r > S * 1.5) shocks.splice(s, 1);
    }
    for (let s = flashes.length - 1; s >= 0; s--) if ((flashes[s].t += dt) > 0.45) flashes.splice(s, 1);

    const drag = Math.exp(-2.5 * dt), cool = Math.exp(-1.05 * dt), fade = Math.min(1, dt * 5);
    const reachP = active ? S * 0.17 : S * 0.13;

    for (let i = 0; i < N; i++) {
      if (flying && group[i] === ROCKET) { alpha[i] = 0; continue; }   // it is out, drawn by the flight canvas
      if (T >= releaseAt[i]) {
        releaseAt[i] = Infinity;
        form[i] = nextForm[i];
        const a = r2[i] * TAU + T, u = rand() * 2 - 1, q = Math.sqrt(1 - u * u), p = power[i];
        const speed = (170 + 1450 * r1[i] * r1[i]) * p * clamp(S / 506, 0.7, 1.1);
        let dx = X[i] - fromX[i], dy = Y[i] - fromY[i];
        const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        VX[i] = VX[i] * 0.15 + (dx * 0.65 + Math.cos(a) * q) * speed;
        VY[i] = VY[i] * 0.15 + (dy * 0.65 + Math.sin(a) * q) * speed;
        VZ[i] = u * speed * 0.8;
        heat[i] = 1;
      }

      let glow = 0;
      if (T < gatherAt[i] && releaseAt[i] === Infinity) {
        // Loose: slow down, drift on a gentle current
        VX[i] = VX[i] * drag + Math.sin(Y[i] * 0.011 + T * 1.3 + r3[i] * 2) * 150 * dt;
        VY[i] = VY[i] * drag + Math.cos(X[i] * 0.011 - T * 1.1 + r3[i] * 2) * 150 * dt;
        VZ[i] *= drag;
        alpha[i] += (1 - alpha[i]) * fade;
        size[i] += (2.5 - size[i]) * fade;
      } else {
        // Bound: a spring pulls it to its place, swirling in at first
        const r = target(i), age = T - gatherAt[i], pull = clamp(age / 1.1, 0, 1);
        const k = 95 * pull * pull * (0.7 + 0.6 * r2[i]) + 3, c = 2 * Math.sqrt(k) * 0.92;
        const dx = out[0] - X[i], dy = out[1] - Y[i], dz = out[2] - Z[i], swirl = (1 - pull) * 5;
        VX[i] += (k * dx + c * (r.vx - VX[i]) - dy * swirl) * dt;
        VY[i] += (k * dy + c * (r.vy - VY[i]) + dx * swirl) * dt;
        VZ[i] += (k * dz - c * VZ[i]) * dt;
        if (out[6] && pull === 1) {                                   // flames stream, they do not spring
          X[i] = out[0]; Y[i] = out[1]; Z[i] = out[2]; VX[i] = r.vx; VY[i] = r.vy; VZ[i] = 0; alpha[i] = out[4];
        }
        glow = out[5] * pull;
        tone[i] += (out[3] - tone[i]) * fade;
        alpha[i] += (out[4] - alpha[i]) * (pull === 1 ? Math.min(1, dt * 12) : fade);
        size[i] += ((form[i] ? 2 : group[i] ? 1.65 : 2) - size[i]) * fade;
      }

      // The shockwave knocks everything it passes
      for (let s = 0; s < shocks.length; s++) {
        const w = shocks[s], dx = X[i] - w.x, dy = Y[i] - w.y, l = Math.hypot(dx, dy);
        if (l >= w.from && l < w.r && l > 1) {
          const kick = (330 * w.strength * (1 - l / (S * 1.6))) / l;
          VX[i] += dx * kick; VY[i] += dy * kick; heat[i] = Math.max(heat[i], 0.6);
        }
      }
      // The pointer and the passing rocket push particles aside
      for (let s = 0; s < 2; s++) {
        const by = s ? wake : pointer;
        if (!by.on || (!s && !form[i] && group[i] && T >= gatherAt[i])) continue;   // icons hold still under the pointer
        const dx = X[i] - by.x, dy = Y[i] - by.y, l2 = dx * dx + dy * dy;
        if (l2 < reachP * reachP && l2 > 1) {
          const l = Math.sqrt(l2), push = (1 - l / reachP) * 5200 * dt / l;
          VX[i] += dx * push; VY[i] += dy * push; VZ[i] += (r1[i] - 0.3) * 900 * dt;
          heat[i] = Math.max(heat[i], (1 - l / reachP) * 0.7);
        }
      }

      X[i] += VX[i] * dt; Y[i] += VY[i] * dt; Z[i] += VZ[i] * dt;
      heat[i] *= cool;
      pts[i * 8 + 7] = Math.max(heat[i], Math.min(1, glow));
    }
  };

  // Reduced motion: no flying, just show the finished picture
  const settle = (showBig) => {
    active = showBig; open = showBig ? 1 : 0; T = 1.1; placeAll(0);
    for (let i = 0; i < N; i++) {
      form[i] = showBig && (!group[i] || group[i] === NETWORK) ? 1 : 0;
      target(i);
      X[i] = out[0]; Y[i] = out[1]; Z[i] = out[2]; tone[i] = out[3]; alpha[i] = out[4];
      size[i] = form[i] ? 2 : group[i] ? 1.65 : 2; pts[i * 8 + 7] = out[5]; VX[i] = VY[i] = VZ[i] = 0;
    }
    draw();
  };

  /* ================= 3. Drawing ================= */

  const program = (vs, fs) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, `precision mediump float;${src}`); gl.compileShader(s); gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const dots = program(`
    attribute vec3 a_pos; attribute vec4 a_col; attribute float a_glow;
    uniform highp vec2 u_res; uniform float u_dpr;
    varying vec4 v_col; varying float v_core; varying float v_glow;
    void main() {
      float grow = 1.0 + a_glow * 3.2;
      gl_Position = vec4(a_pos.x / u_res.x * 2.0 - 1.0, 1.0 - a_pos.y / u_res.y * 2.0, 0.0, 1.0);
      gl_PointSize = max(1.5, a_pos.z * u_dpr * grow);
      v_col = a_col; v_core = 1.0 / grow; v_glow = a_glow;
    }`, `
    varying vec4 v_col; varying float v_core; varying float v_glow;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float core = v_glow > 2.5 ? 0.0 : 1.0 - smoothstep(v_core * 0.6, v_core, d);   // > 2.5 = a flash
      float halo = clamp(v_glow * 0.45 * pow(max(0.0, 1.0 - d), 2.0), 0.0, 1.0) * (1.0 - core);
      vec3 rgb = v_col.rgb * core + mix(v_col.rgb, vec3(0.13, 0.4, 1.0), 0.8) * halo;
      gl_FragColor = vec4(rgb, core + halo) * v_col.a;
    }`);
  const lines = program(`
    attribute vec2 a_pos; attribute vec4 a_col; uniform highp vec2 u_res; varying vec4 v_col;
    void main() { gl_Position = vec4(a_pos.x / u_res.x * 2.0 - 1.0, 1.0 - a_pos.y / u_res.y * 2.0, 0.0, 1.0); v_col = a_col; }`, `
    varying vec4 v_col; void main() { gl_FragColor = vec4(v_col.rgb * v_col.a, v_col.a); }`);
  if (!dots || !lines) return;

  const RING = 120;
  const pts = new Float32Array((N + 8) * 8), segs = new Float32Array((N + RING * 6) * 12);
  const bufP = gl.createBuffer(), bufL = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, bufP); gl.bufferData(gl.ARRAY_BUFFER, pts.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, bufL); gl.bufferData(gl.ARRAY_BUFFER, segs.byteLength, gl.DYNAMIC_DRAW);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  const bind = (prog, buf, data, count, stride, attrs) => {
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * stride));
    let at = 0;
    attrs.forEach(([name, n]) => { const l = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, stride * 4, at * 4); at += n; });
    gl.uniform2f(gl.getUniformLocation(prog, "u_res"), box.w, box.h);
  };

  const draw = () => {
    const { cx, cy } = box;
    let nl = 0;
    const line = (x0, y0, x1, y1, r, g, b, a0, a1) => { segs.set([x0, y0, r, g, b, a0, x1, y1, r, g, b, a1], nl * 12); nl++; };
    for (let i = 0; i < N; i++) {
      const persp = 1100 / (1100 - clamp(Z[i], -900, 650)), o = i * 8, x = cx + (X[i] - cx) * persp, y = cy + (Y[i] - cy) * persp;
      const c = tone[i] * (1 - heat[i] * 0.5), a = alpha[i];
      const r = mix(0.95, 0.12, c), g = mix(0.95, 0.4, c), b = mix(0.97, 1, c);
      pts[o] = x; pts[o + 1] = y; pts[o + 2] = size[i] * persp;
      pts[o + 3] = r; pts[o + 4] = g; pts[o + 5] = b; pts[o + 6] = a;
      const v = Math.hypot(VX[i], VY[i]);
      if (v > 170) line(x, y, x - VX[i] * 0.032, y - VY[i] * 0.032, r, g, b, Math.min(0.6, v / 1300) * a, 0);
    }
    let np = N;
    flashes.forEach((f) => {
      if (np >= N + 8) return;
      const k = 1 - f.t / 0.45;
      pts.set([f.x, f.y, 34, 0.75, 0.86, 1, k * k * 0.85, 3], np * 8); np++;
    });
    shocks.slice(-6).forEach((s) => {
      const a = Math.max(0, 1 - s.r / (box.S * 1.3)) * 0.8 * s.strength;
      for (let i = 0; i < RING; i++) {
        const p = (i / RING) * TAU, q = ((i + 1) / RING) * TAU;
        line(s.x + Math.cos(p) * s.r, s.y + Math.sin(p) * s.r, s.x + Math.cos(q) * s.r, s.y + Math.sin(q) * s.r, 0.3, 0.55, 1, a, a);
      }
    });
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clear(gl.COLOR_BUFFER_BIT);
    if (nl) { bind(lines, bufL, segs, nl * 2, 6, [["a_pos", 2], ["a_col", 4]]); gl.drawArrays(gl.LINES, 0, nl * 2); }
    bind(dots, bufP, pts, np, 8, [["a_pos", 3], ["a_col", 4], ["a_glow", 1]]);
    gl.uniform1f(gl.getUniformLocation(dots, "u_dpr"), box.dpr);
    gl.drawArrays(gl.POINTS, 0, np);
  };

  /* ================= 4. Rocket flight =================
     Runs on its own canvas, fixed over the whole window, so the rocket can pass
     over every part of the page. The canvas is removed when the smoke is gone. */

  const sprite = (size, paint) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    paint(c.getContext("2d"), size);
    return c;
  };
  const blob = (g, x, y, r, rgb, a) => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  let puffs = null, fire = null, flight = null;

  const fly = () => {
    if (flying) return;
    if (still.matches) {                                              // no flight: the rocket just lights up for a moment
      for (let i = START[ROCKET]; i < START[ROCKET] + COUNT[ROCKET]; i++) pts[i * 8 + 7] = 0.9;
      draw(); setTimeout(() => settle(active), 700);
      return;
    }
    puffs ||= Array.from({ length: 5 }, () => sprite(128, (g) => {       // lumpy clouds, not round dots
      for (let i = 0; i < 34; i++) {
        const a = rand() * TAU, d = Math.pow(rand(), 0.6) * 44, r = 7 + rand() * 17;
        blob(g, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, rand() < 0.35 ? "150,164,196" : "226,230,240", 0.15);
      }
    }));
    fire ||= sprite(128, (g) => { blob(g, 64, 64, 64, "40,110,255", 0.75); blob(g, 64, 64, 30, "210,228,255", 0.95); });

    const layer = flight ? flight.layer : document.createElement("canvas");
    const smoke = flight ? flight.smoke : [];
    if (flight) cancelAnimationFrame(flight.frame);
    layer.className = "flight-canvas";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    const g = layer.getContext("2d");
    const self = (flight = { layer, smoke, frame: 0 });
    const HOLD = 0.35;                                                // engine burns before take-off
    let t = 0, last = performance.now(), W = 0, H = 0, time = 0, travelled = 0;
    flying = true;

    const puff = (x, y, vx, vy, r, life, a) => smoke.push({ x, y, vx, vy, r, life, a, age: 0, rot: rand() * TAU, spin: (rand() - 0.5) * 0.8, img: puffs[Math.floor(rand() * 5)] });

    // One lap: up from the parking spot, left over the headline, down the side, along the bottom, home
    const route = () => {
      const c = canvas.getBoundingClientRect(), sx = c.left + refs[ROCKET].x, sy = c.top + refs[ROCKET].y;
      const ux = Math.sin(LEAN), uy = -Math.cos(LEAN), up = Math.min(H * 0.2, 150);
      const m = refs[ROCKET].s * 1.5, inX = (v) => clamp(v, m, W - m), inY = (v) => clamp(v, m, H - m);   // keep clear of the edges
      const p = [[sx, sy], [sx + ux * up * 0.8, sy + uy * up], [inX(W * 0.56), inY(H * 0.15)], [inX(W * 0.26), inY(H * 0.15)], [inX(W * 0.07), H * 0.45],
        [inX(W * 0.18), inY(H * 0.82)], [inX(W * 0.42), inY(H * 0.88)], [sx - Math.max(W * 0.05, up * 0.45), sy < H ? Math.min(sy + up * 0.45, Math.max(H - m, sy)) : sy + up], [sx, sy]];
      const at = [], len = [0];
      for (let k = 0; k < p.length - 1; k++) {
        const a = p[k - 1] || [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]], b = p[k], e = p[k + 1], f = p[k + 2] || [2 * e[0] - b[0], 2 * e[1] - b[1]];
        for (let i = 0; i < 24; i++) {
          const u = i / 24, u2 = u * u, u3 = u2 * u;
          at.push([0, 1].map((d) => 0.5 * (2 * b[d] + (e[d] - a[d]) * u + (2 * a[d] - 5 * b[d] + 4 * e[d] - f[d]) * u2 + (3 * b[d] - a[d] - 3 * e[d] + f[d]) * u3)));
        }
      }
      at.push(p[p.length - 1]);
      for (let i = 1; i < at.length; i++) len.push(len[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
      return { at, len, total: len[len.length - 1] };
    };
    const along = (r, s) => {
      let i = 1;
      while (i < r.at.length - 1 && r.len[i] < s) i++;
      const f = clamp((s - r.len[i - 1]) / (r.len[i] - r.len[i - 1] || 1), 0, 1), a = r.at[i - 1], b = r.at[i];
      return [mix(a[0], b[0], f), mix(a[1], b[1], f)];
    };
    // Share of the lap done at share f of the time: speeds up, cruises, slows down to land
    const IN = 0.22, OUT = 0.26, AREA = 1 - IN / 2 - OUT / 2;
    const progress = (f) => (f < IN ? (f * f) / (2 * IN) : f < 1 - OUT ? f - IN / 2 : AREA - ((1 - f) * (1 - f)) / (2 * OUT)) / AREA;

    const drawRocket = (x, y, angle, s, yaw, burn) => {
      const cs = Math.cos(angle), sn = Math.sin(angle), cw = Math.cos(yaw), sw = Math.sin(yaw), d = forms[0];
      g.save(); g.translate(x, y); g.rotate(angle);
      g.globalCompositeOperation = "lighter";
      const f = s * (0.9 + burn * 1.1) * (0.92 + rand() * 0.16);
      g.globalAlpha = 0.9; g.drawImage(fire, -s * 0.42, s * 0.42, s * 0.84, f * 1.25);
      g.globalAlpha = 0.35; g.drawImage(fire, -s * 1.3, -s * 0.5, s * 2.6, s * 2.9);
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 0.94; g.fillStyle = "#0d0d10";   // solid hull, so text does not show through
      g.beginPath();
      for (let k = 0; k <= 20; k++) { const v = -1 + (k / 20) * 1.44; g.lineTo(hull(Math.min(v, 0.42)) * s, v * s); }
      for (let k = 20; k >= 0; k--) { const v = -1 + (k / 20) * 1.44; g.lineTo(-hull(Math.min(v, 0.42)) * s, v * s); }
      g.fill(); g.restore();
      const dot = Math.max(1.5, s * 0.03);
      for (let pass = 0; pass < 2; pass++) {
        g.fillStyle = pass ? "#3b7bff" : "#f4f5f8";
        for (let i = START[ROCKET]; i < START[ROCKET] + COUNT[ROCKET]; i++) {
          const o = i * STRIDE;
          let px = d[o], py = d[o + 1], pz = d[o + 2], a = d[o + 4], blue = d[o + 3] > 0.5;
          if (d[o + 5] === 2) {
            const life = (r1[i] + t * (1.6 + r2[i])) % 1, w = (0.16 * (1 - life) + 0.04) * Math.sqrt(r3[i]), an = r2[i] * 97;
            px = Math.cos(an) * w; pz = Math.sin(an) * w; py = 0.48 + life * (0.6 + burn * 0.9); a = 1 - life; blue = life > 0.35;
          }
          if (blue !== !!pass) continue;
          const zz = pz * cw - px * sw; px = px * cw + pz * sw;
          g.globalAlpha = clamp(a * (0.66 + zz * 0.9), 0.06, 1);
          g.fillRect(x + (px * cs - py * sn) * s - dot / 2, y + (px * sn + py * cs) * s - dot / 2, dot, dot);
        }
      }
      g.globalAlpha = 1;
    };

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now; t += dt;
      const dpr = Math.min(1.5, devicePixelRatio || 1);
      if (W !== innerWidth || H !== innerHeight) {
        W = innerWidth; H = innerHeight;
        layer.width = Math.round(W * dpr); layer.height = Math.round(H * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);

      let rocketNow = null;
      if (flying && flight === self) {
        const r = route();
        time ||= clamp(r.total / 640, 3.4, 4.8);
        const f = clamp((t - HOLD) / time, 0, 1), s = progress(f) * r.total;
        const [x, y] = along(r, s), a = along(r, Math.max(0, s - 6)), b = along(r, Math.min(r.total, s + 6));
        let angle = Math.atan2(b[0] - a[0], a[1] - b[1]);              // nose first
        const edge = Math.min(f, 1 - f) / 0.05;
        if (edge < 1) { let d = angle - LEAN; d = Math.atan2(Math.sin(d), Math.cos(d)); angle = LEAN + d * edge; }
        const lift = Math.sin(Math.PI * clamp(f, 0, 1)), scale = refs[ROCKET].s * mix(1, 1.8, Math.sqrt(lift)), burn = f > 0 && f < 1 ? 0.35 + lift * 0.65 : 0.25;
        const bx = -Math.sin(angle), by = Math.cos(angle);             // straight back out of the engine
        const nx = x + bx * scale * 0.75, ny = y + by * scale * 0.75;
        if (t < HOLD + 0.25) for (let i = 0; i < 2; i++) {              // take-off cloud
          const side = rand() < 0.5 ? -1 : 1, v = 40 + rand() * 130;
          puff(nx, ny, side * v + bx * 40, 20 + rand() * 40, scale * (0.5 + rand() * 0.5), 1.6 + rand(), 0.5);
        }
        for (travelled += travelled ? 0 : 0.01; travelled < s; travelled += 7) {   // the trail
          const [qx, qy] = along(r, travelled), j = scale * 0.3;
          puff(qx + bx * scale * 0.8 + (rand() - 0.5) * j, qy + by * scale * 0.8 + (rand() - 0.5) * j,
            bx * (30 + rand() * 60) + (rand() - 0.5) * 70, by * (30 + rand() * 60) + (rand() - 0.5) * 70 - 8,
            scale * (0.25 + rand() * rand() * 0.95), 1.5 + rand() * 1.9, 0.3 + rand() * 0.3);
        }
        rocketNow = [x, y, angle, scale, Math.sin(f * Math.PI * 4) * 0.9, burn];
        const c = canvas.getBoundingClientRect();
        wake.on = f > 0.02 && f < 0.97; wake.x = x - c.left; wake.y = y - c.top;
        if (f >= 1) land();
      }

      for (let i = smoke.length - 1; i >= 0; i--) if ((smoke[i].age += dt) > smoke[i].life) smoke.splice(i, 1);
      for (const p of smoke) {
        const q = p.age / p.life, slow = Math.exp(-1.4 * dt), r = p.r * (0.45 + 1.5 * (1 - Math.exp(-2.2 * p.age)));
        p.vx *= slow; p.vy *= slow; p.x += p.vx * dt; p.y += (p.vy - 9 * q) * dt; p.rot += p.spin * dt;
        g.globalAlpha = p.a * Math.min(1, p.age * 14) * Math.pow(1 - q, 1.5);
        const c = Math.cos(p.rot) * dpr, z = Math.sin(p.rot) * dpr;
        g.setTransform(c, z, -z, c, p.x * dpr, p.y * dpr);
        g.drawImage(p.img, -r, -r, r * 2, r * 2);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (rocketNow) drawRocket(...rocketNow);
      if (flying || smoke.length) self.frame = requestAnimationFrame(tick);
      else { layer.remove(); flight = null; }
    };
    self.frame = requestAnimationFrame(tick);
  };

  /* ================= 5. Website maker =================
     The window itself is HTML (.maker in index.html) animated in style.css. */

  const maker = document.querySelector(".maker");
  const MAKER_MS = 2000;                                              // how long the window stays; keep in step with style.css
  let makerTimer = 0;
  const closeMaker = () => { clearTimeout(makerTimer); if (maker) maker.classList.remove("is-playing"); };
  const make = () => {
    if (!maker) return;
    const { x, y } = refs[WEB];
    closeMaker();
    maker.style.left = `${box.cx}px`; maker.style.top = `${box.cy + canvas.offsetTop}px`;
    maker.style.setProperty("--from-x", `${x - box.cx}px`); maker.style.setProperty("--from-y", `${y - box.cy}px`);
    void maker.offsetWidth;                                           // restart the animation
    maker.classList.add("is-playing");
    makerTimer = setTimeout(closeMaker, MAKER_MS);
    if (still.matches) return;
    shock(x, y, 0.45);
    blastGroup(WEB, x, y, 0, 0.6, MAKER_MS / 1000 - 0.35);
  };

  /* ================= Page wiring ================= */

  let maxDpr = 2;
  const measure = () => {
    const c = canvas.getBoundingClientRect(), o = orbit.getBoundingClientRect();
    const dx = o.left + o.width / 2 - c.left - box.cx, dy = o.top + o.height / 2 - c.top - box.cy;
    box.w = c.width; box.h = c.height; box.S = o.width; box.dpr = Math.min(maxDpr, devicePixelRatio || 1);
    box.cx += dx; box.cy += dy;
    for (let i = 0; i < N; i++) { X[i] += dx; Y[i] += dy; }            // keep the picture in place on resize
    const w = Math.round(box.w * box.dpr), h = Math.round(box.h * box.dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (still.matches) settle(active);
  };

  let frame = 0, last = 0, visible = true, slow = 0;
  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    const dt = (now - last) / 1000;
    last = now;
    if (dt > 0.034 && dt < 0.2) { if (++slow === 45 && maxDpr > 1) { maxDpr = 1; measure(); } } else if (slow > 0) slow -= 0.25;
    const time = Math.min(dt, 0.066), parts = Math.ceil(time / 0.017);  // small steps keep the springs steady
    for (let i = 0; i < parts; i++) step(time / parts);
    draw();
    orbit.dataset.state = active ? (T > formedAt ? "formed" : "blast") : "home";
  };
  const run = () => {
    cancelAnimationFrame(frame); frame = 0;
    if (still.matches) { settle(active); return; }
    if (visible) { last = performance.now(); frame = requestAnimationFrame(loop); }
  };

  hero.prepend(canvas);
  orbit.classList.add("is-live");
  measure();
  placeAll(0);
  for (let i = 0; i < N; i++) {                                        // opening: particles fly in and build the scene
    const a = rand() * TAU, d = box.S * (0.5 + rand() * 1.1);
    X[i] = box.cx + Math.cos(a) * d; Y[i] = box.cy + Math.sin(a) * d; Z[i] = (rand() - 0.5) * 500;
    gatherAt[i] = 0.1 + rand() * 0.5; tone[i] = r1[i]; size[i] = 1.6;
  }

  const locate = (e) => { const c = canvas.getBoundingClientRect(); pointer.x = e.clientX - c.left; pointer.y = e.clientY - c.top; pointer.on = true; };
  hero.addEventListener("pointermove", (e) => {
    locate(e);
    if (active && Math.hypot(pointer.x - box.cx, pointer.y - box.cy) < box.S / 2) leaveAt = Math.max(leaveAt, T + 3);
  });
  hero.addEventListener("pointerdown", locate);
  ["pointerleave", "pointercancel"].forEach((t) => hero.addEventListener(t, () => { pointer.on = false; }));
  hero.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") pointer.on = false; });

  buttons.forEach((b, g) => {
    if (!b) return;
    b.addEventListener("click", (e) => { e.stopPropagation(); touched = true; tap(g); });
    b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hover = g; });
    b.addEventListener("pointerleave", () => { hover = 0; });
    b.addEventListener("focus", () => { if (b.matches(":focus-visible")) hover = g; });
    b.addEventListener("blur", () => { hover = 0; });
  });

  // Tapping the middle: shatter the pyramid, or send the big form home
  orbit.addEventListener("click", (e) => {
    locate(e);
    if (e.pointerType && e.pointerType !== "mouse") pointer.on = false;
    if (active) { leaveOrShake(); return; }
    if (still.matches) return;
    shock(pointer.x, pointer.y, 1);
    if (Math.hypot(pointer.x - box.cx, pointer.y - box.cy) < box.S * 0.17) blastGroup(0, pointer.x, pointer.y, 0, 0.8, 0.95);
  });

  new ResizeObserver(measure).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(orbit);
  still.addEventListener("change", run);
  canvas.addEventListener("webglcontextlost", () => {                 // graphics card reset: fall back to the static logo
    visible = false; cancelAnimationFrame(frame); canvas.remove(); orbit.classList.remove("is-live");
  });
})();
