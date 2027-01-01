// bigM Lab: Open Download Accelerator page (oda.html)
//
// 1. The demo: packets fly from a server into a file made of cells. Every connection
//    has its own part of the file; one that is finished takes over half of the largest
//    part that is left, as the real program does. A tap pauses, another one resumes.
//    The speeds are made up. Each connection is limited and so is the line, so more
//    connections help only up to a point.
// 2. The dark/light picture with a divider to drag.

(() => {
  const compare = document.querySelector(".compare");
  if (compare) {
    const range = compare.querySelector("input");
    const move = () => compare.style.setProperty("--x", `${range.value}%`);
    range.addEventListener("input", move); move();
  }

  const stage = document.querySelector(".pipe-stage"), slider = document.querySelector("#connections");
  if (!stage || !slider) return;
  const canvas = stage.querySelector("canvas"), g = canvas.getContext("2d");
  const count = document.querySelector("#connections-count"), status = document.querySelector(".pipe-status");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const COLS = 20, ROWS = 26, FOLD = 6;                  // the file, with a folded corner
  const PER_CONNECTION = 14, LINE = 150, FLIGHT = 0.75;  // cells per second, and seconds in the air
  const BLUE = "#3b7bff", WHITE = "#f2f2f3";

  const cells = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (c - (COLS - FOLD) < r) cells.push({ c, r, full: false, hot: 0 });

  let w = 0, h = 0, size = 10, fx = 0, fy = 0, sx = 0;
  let lanes = [], packets = [], filled = 0, paused = false, phase = "run", t = 0, last = 0, frame = 0, visible = true, shown = "";

  const layout = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = stage.clientWidth; h = stage.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    size = Math.min((w * 0.46) / COLS, (h * 0.86) / ROWS);
    fx = w * 0.95 - size * COLS; fy = (h - size * ROWS) / 2; sx = w * 0.05;
    if (!frame) draw();
  };
  const spot = (cell) => [fx + (cell.c + 0.5) * size, fy + (cell.r + 0.5) * size];
  const gate = (i) => [sx + w * 0.11, h / 2 + ((i + 0.5) / lanes.length - 0.5) * h * 0.66];

  // Share what is left between the connections, in one piece each
  const share = () => {
    const n = Number(slider.value), left = lanes.flatMap((l) => l.todo).sort((a, b) => a - b);
    lanes = Array.from({ length: n }, (_, i) => ({ todo: left.slice(Math.floor(i * left.length / n), Math.floor((i + 1) * left.length / n)), wait: Math.random() * 0.3 }));
  };
  const restart = () => {
    cells.forEach((c) => { c.full = false; c.hot = 0; });
    lanes = [{ todo: cells.map((_, i) => i), wait: 0 }]; packets = []; filled = 0; phase = "run"; t = 0; share();
  };

  const along = (p) => {
    const [x0, y0] = p.from, [x1, y1] = spot(cells[p.cell]), u = p.u, v = 1 - u, bend = (x1 - x0) * 0.5;
    return [v * v * v * x0 + 3 * v * v * u * (x0 + bend) + 3 * v * u * u * (x1 - bend) + u * u * u * x1, v * v * v * y0 + 3 * v * v * u * y0 + 3 * v * u * u * y1 + u * u * u * y1];
  };

  const step = (dt) => {
    cells.forEach((c) => { c.hot *= Math.exp(-3.2 * dt); });
    if (phase === "run") {
      const rate = Math.min(PER_CONNECTION, LINE / lanes.length);
      lanes.forEach((l, i) => {
        l.wait -= dt;
        if (l.wait > 0) return;
        if (!l.todo.length) {
          const most = lanes.reduce((a, b) => (b.todo.length > a.todo.length ? b : a));
          if (most.todo.length < 2) return;
          l.todo = most.todo.splice(Math.ceil(most.todo.length / 2));
        }
        packets.push({ from: gate(i), cell: l.todo.shift(), u: 0, v: (0.85 + Math.random() * 0.3) / FLIGHT });
        l.wait += (0.75 + Math.random() * 0.5) / rate;
        if (l.wait < 0) l.wait = 0;
      });
      packets = packets.filter((p) => {
        if ((p.u += p.v * dt) < 1) return true;
        const c = cells[p.cell]; c.full = true; c.hot = 1; filled++;
        return false;
      });
      if (filled === cells.length) { phase = "done"; t = 0; }
    } else if ((t += dt) > (phase === "done" ? 1.7 : 1)) phase === "done" ? burst() : restart();
  };

  const burst = () => {
    phase = "burst"; t = 0;
    const cx = fx + COLS * size / 2, cy = fy + ROWS * size / 2;
    cells.forEach((c) => { const [x, y] = spot(c), a = Math.atan2(y - cy, x - cx) + (Math.random() - 0.5) * 1.2, v = 120 + Math.random() * 520; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; });
  };

  const draw = () => {
    g.clearRect(0, 0, w, h);
    const live = phase === "run" && !paused, s = size * 0.78;

    // Server: three units with lights
    for (let i = 0; i < 3; i++) {
      const uh = h * 0.2, y = h / 2 + (i - 1) * (uh + h * 0.03) - uh / 2;
      g.fillStyle = "#19191c"; g.strokeStyle = "#2e2e33"; g.lineWidth = 1;
      g.beginPath(); g.roundRect(sx, y, w * 0.11, uh, 7); g.fill(); g.stroke();
      for (let k = 0; k < 3; k++) {
        g.fillStyle = live && Math.sin(last / 90 + i * 2.1 + k * 1.7) > 0.1 ? BLUE : "#3a3b42";
        g.beginPath(); g.arc(sx + w * 0.028 + k * w * 0.027, y + uh / 2, Math.max(1.6, w * 0.005), 0, 7); g.fill();
      }
    }
    // Lanes
    if (phase === "run") lanes.forEach((l, i) => {
      if (!l.todo.length) return;
      const [x0, y0] = gate(i), [x1, y1] = spot(cells[l.todo[0]]), b = (x1 - x0) * 0.5;
      g.strokeStyle = `rgba(59, 123, 255, ${paused ? 0.1 : 0.24})`; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + b, y0, x1 - b, y1, x1, y1); g.stroke();
    });
    // File
    const sweep = phase === "done" ? t / 0.7 * (COLS + ROWS) : -99;
    cells.forEach((c) => {
      let [x, y] = spot(c), a = 1;
      if (phase === "burst") { const d = (1 - Math.exp(-2.6 * t)) / 2.6; x += c.vx * d; y += c.vy * d; a = Math.max(0, 1 - t / 0.95); }
      const shine = Math.max(c.hot, 1 - Math.min(1, Math.abs(c.c + c.r - sweep) / 4));
      g.globalAlpha = a * (c.full ? (paused ? 0.55 : 1) : 1);
      g.fillStyle = c.full ? (shine > 0.05 ? `rgb(${59 + 183 * shine}, ${123 + 119 * shine}, 255)` : BLUE) : "#222328";
      const q = s * (1 + c.hot * 0.35); g.fillRect(x - q / 2, y - q / 2, q, q);
    });
    g.globalAlpha = 1;
    // Packets with a short tail
    packets.forEach((p) => {
      const [x, y] = along(p), [tx, ty] = along({ ...p, u: Math.max(0, p.u - 0.07) });
      g.strokeStyle = "rgba(120, 165, 255, 0.55)"; g.lineWidth = s * 0.45; g.lineCap = "round"; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke();
      g.fillStyle = WHITE; g.fillRect(x - s * 0.42, y - s * 0.42, s * 0.84, s * 0.84);
    });
    if (paused) {                                         // pause sign over the file
      const cx = fx + COLS * size / 2, cy = h / 2, b = size * 1.5;
      g.fillStyle = "rgba(10, 10, 11, 0.82)"; g.beginPath(); g.arc(cx, cy, size * 4.4, 0, 7); g.fill();
      g.fillStyle = WHITE; g.fillRect(cx - b * 1.15, cy - b * 1.3, b * 0.75, b * 2.6); g.fillRect(cx + b * 0.4, cy - b * 1.3, b * 0.75, b * 2.6);
    }
    const pct = Math.floor((filled / cells.length) * 100);
    const text = phase === "run" ? (paused ? `Paused at ${pct}%. Tap to go on, nothing is lost.` : `Downloading, ${pct}%. Tap to pause.`) : "Done. Tap to start again.";
    if (text !== shown) status.textContent = shown = text;
  };

  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!paused) step(dt);
    draw();
  };
  const run = () => {
    cancelAnimationFrame(frame); frame = 0;
    if (still.matches) {                                  // no motion: a picture of a download halfway
      restart(); lanes.forEach((l) => l.todo.splice(0, Math.ceil(l.todo.length * 0.55)).forEach((i) => { cells[i].full = true; filled++; }));
      draw(); status.textContent = shown = "Each connection fills its own part of the file."; return;
    }
    if (visible) { last = performance.now(); frame = requestAnimationFrame(loop); }
  };

  const label = () => {
    count.textContent = slider.value === "1" ? "1 connection" : `${slider.value} connections`;
    slider.style.setProperty("--p", `${((slider.value - 1) / 31) * 100}%`);   // the blue part of the track
  };
  slider.addEventListener("input", () => { label(); if (still.matches) run(); else if (phase === "run") share(); });
  stage.addEventListener("click", () => {
    if (still.matches) return;
    if (phase === "run") paused = !paused; else if (phase === "done") burst();
  });

  restart(); label();
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(stage);
  still.addEventListener("change", run);
})();
