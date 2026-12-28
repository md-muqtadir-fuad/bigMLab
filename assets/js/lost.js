// bigM Lab: the particle "404" on the not-found page
//
// The number is drawn once, sampled into dots, and each dot is held in place by
// a spring. The pointer pushes dots aside; a tap blows the number apart and it
// builds itself again. With reduced motion, or without canvas, the plain number stays.

(() => {
  const stage = document.querySelector(".lost"), code = document.querySelector(".lost-code");
  if (!stage || !code || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
  if (!g) return;
  canvas.setAttribute("aria-hidden", "true");

  const pointer = { x: 0, y: 0, on: false };
  let dots = [], w = 0, h = 0, size = 2, loose = 0, last = 0;

  const build = () => {
    const box = stage.getBoundingClientRect(), at = code.getBoundingClientRect(), style = getComputedStyle(code);
    const dpr = Math.min(2, devicePixelRatio || 1);
    w = box.width; h = box.height;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    const probe = document.createElement("canvas"), p = probe.getContext("2d", { willReadFrequently: true });
    probe.width = Math.ceil(at.width); probe.height = Math.ceil(at.height);
    p.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    p.textAlign = "center"; p.textBaseline = "middle";
    p.fillText(code.textContent, probe.width / 2, probe.height / 2);
    const px = p.getImageData(0, 0, probe.width, probe.height).data;
    const half = p.measureText("0").width / 2, step = Math.max(3.4, parseFloat(style.fontSize) / 62), old = dots;

    size = step * 0.52; dots = [];
    for (let y = step / 2; y < probe.height; y += step) {
      for (let x = step / 2; x < probe.width; x += step) {
        if (px[(Math.floor(y) * probe.width + Math.floor(x)) * 4 + 3] < 128) continue;
        const from = old[dots.length], a = Math.random() * Math.PI * 2, d = 200 + Math.random() * w * 0.5;
        const hx = at.left - box.left + x, hy = at.top - box.top + y;
        dots.push({ hx, hy, x: from ? from.x : hx + Math.cos(a) * d, y: from ? from.y : hy + Math.sin(a) * d, vx: 0, vy: 0,
          k: 0.6 + Math.random() * 0.8, blue: Math.abs(x - probe.width / 2) < half });   // the zero is blue
      }
    }
  };

  const blast = (x, y) => {
    loose = 0.55;
    dots.forEach((d) => {
      const dx = d.x - x, dy = d.y - y, l = Math.hypot(dx, dy) || 1, a = Math.random() * Math.PI * 2, v = 250 + Math.random() * Math.random() * 1500;
      d.vx += (dx / l * 0.7 + Math.cos(a) * 0.8) * v; d.vy += (dy / l * 0.7 + Math.sin(a) * 0.8) * v;
    });
  };

  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.033);
    last = now; loose = Math.max(0, loose - dt);
    g.clearRect(0, 0, w, h);
    const reach = 90, slow = Math.exp(-(loose ? 2.4 : 0) * dt);
    for (const blue of [false, true]) {
      g.fillStyle = blue ? "#3b7bff" : "#f2f2f3";
      for (const d of dots) {
        if (d.blue !== blue) continue;
        if (loose) { d.vx *= slow; d.vy *= slow; }
        else { const k = 60 * d.k, c = 2 * Math.sqrt(k) * 0.8; d.vx += (k * (d.hx - d.x) - c * d.vx) * dt; d.vy += (k * (d.hy - d.y) - c * d.vy) * dt; }
        if (pointer.on) {
          const dx = d.x - pointer.x, dy = d.y - pointer.y, l = Math.hypot(dx, dy);
          if (l < reach && l > 0.1) { const f = (1 - l / reach) * 5200 * dt / l; d.vx += dx * f; d.vy += dy * f; }
        }
        d.x += d.vx * dt; d.y += d.vy * dt;
        g.fillRect(d.x - size / 2, d.y - size / 2, size, size);
      }
    }
    requestAnimationFrame(frame);
  };

  const locate = (e) => { const b = stage.getBoundingClientRect(); pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; };
  stage.addEventListener("pointermove", (e) => { locate(e); pointer.on = true; });
  ["pointerleave", "pointercancel"].forEach((t) => stage.addEventListener(t, () => { pointer.on = false; }));
  stage.addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") pointer.on = false; });
  stage.addEventListener("click", (e) => { if (!e.target.closest("a")) { locate(e); blast(pointer.x, pointer.y); } });

  document.fonts.load(`700 100px Onest`, "404").finally(() => {      // sample the real font, not the fallback
    stage.prepend(canvas);
    stage.classList.add("is-live");
    build();
    new ResizeObserver(build).observe(stage);
    last = performance.now();
    requestAnimationFrame(frame);
  });
})();
