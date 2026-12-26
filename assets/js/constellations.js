/* Education page: draws each stage as a signal constellation on a small screen.
   The symbols start as noise and settle when you scroll to them; hovering adds a little noise again. */
(function () {
  const screens = [...document.querySelectorAll(".scope canvas")];
  if (!screens.length) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const gaussian = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

  // Ideal positions, between -1 and 1. 2 points: BPSK. 4, 16, 64, 256: a square grid (QAM).
  function idealPoints(count) {
    if (count === 2) return [[-0.6, 0], [0.6, 0]];
    const side = Math.sqrt(count), points = [];
    for (let i = 0; i < side; i++) for (let q = 0; q < side; q++) points.push([(2 * i / (side - 1) - 1) * 0.8, (2 * q / (side - 1) - 1) * 0.8]);
    return points;
  }

  const scopes = screens.map(canvas => {
    const count = Number(canvas.dataset.points), ideal = idealPoints(count);
    const spacing = count === 2 ? 0.55 : 1.6 / (Math.sqrt(count) - 1);
    const perPoint = count <= 2 ? 60 : count <= 16 ? 16 : 7;
    const samples = ideal.flatMap(point => Array.from({ length: perPoint }, () => ({
      point, i: gaussian(), q: gaussian(), phase: Math.random() * 6.28, speed: 0.4 + Math.random() * 0.8
    })));
    return {
      canvas, ideal, samples, spacing,
      rest: spacing * 0.075,          // noise once settled
      noise: calm ? spacing * 0.075 : 0.5, seen: calm, kick: 0,
      live: canvas.closest(".stage").classList.contains("is-current"), from: 0, to: 0, hop: 0
    };
  });

  function paint(s, t) {
    const { canvas } = s, ratio = Math.min(2, window.devicePixelRatio || 1), size = canvas.clientWidth;
    if (!size) return;
    if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
    const c = canvas.getContext("2d"), half = size / 2, scale = half * 0.86;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, size, size);

    // graticule
    c.lineWidth = 1;
    for (let k = -4; k <= 4; k++) {
      c.strokeStyle = k === 0 ? "rgba(236,233,224,.28)" : "rgba(236,233,224,.07)";
      const at = Math.round(half + k * half / 4.5) + 0.5;
      c.beginPath(); c.moveTo(at, 0); c.lineTo(at, size); c.moveTo(0, at); c.lineTo(size, at); c.stroke();
    }
    c.fillStyle = "rgba(236,233,224,.5)";
    c.font = "11px 'JetBrains Mono', monospace";
    c.fillText("I", size - 14, half - 6);
    c.fillText("Q", half + 6, 14);

    // the stage still in progress keeps transmitting: a symbol hops from point to point
    if (s.live && !calm) {
      if (t > s.hop) { s.from = s.to; s.to = Math.floor(Math.random() * s.ideal.length); s.hop = t + 0.9; }
      const p = 1 - Math.pow(1 - Math.min(1, (0.9 - (s.hop - t)) / 0.45), 3);
      const a = s.ideal[s.from], b = s.ideal[s.to];
      const x = half + (a[0] + (b[0] - a[0]) * p) * scale, y = half - (a[1] + (b[1] - a[1]) * p) * scale;
      c.strokeStyle = "rgba(255,227,189,.45)"; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(half + a[0] * scale, half - a[1] * scale); c.lineTo(x, y); c.stroke();
      c.fillStyle = "#FFF1DC"; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill();
    }

    // received symbols
    const dot = s.ideal.length > 16 ? 1.15 : 1.5;
    c.fillStyle = "rgba(240,154,72,.62)";
    s.samples.forEach(m => {
      const drift = calm ? 0 : Math.sin(t * m.speed + m.phase) * 0.35;
      c.beginPath();
      c.arc(half + (m.point[0] + (m.i + drift) * s.noise) * scale, half - (m.point[1] + (m.q - drift) * s.noise) * scale, dot, 0, 7);
      c.fill();
    });
  }

  let before = 0;
  function frame(now) {
    const t = now / 1000, dt = Math.min(0.05, t - before);
    before = t;
    scopes.forEach(s => {
      const box = s.canvas.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      if (box.top < window.innerHeight * 0.8) s.seen = true;
      s.kick = Math.max(0, s.kick - dt);
      const target = s.kick > 0 ? s.spacing * 0.34 : s.seen ? s.rest : 0.5;
      s.noise += (target - s.noise) * Math.min(1, dt * (s.kick > 0 ? 9 : 2.6));
      paint(s, t);
    });
    if (!calm) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (calm) window.addEventListener("resize", () => requestAnimationFrame(frame));

  scopes.forEach(s => {
    const stage = s.canvas.closest(".stage"), disturb = () => { s.kick = 0.35; };
    stage.addEventListener("mouseenter", disturb);
    stage.addEventListener("focusin", disturb);
    s.canvas.addEventListener("click", disturb);
  });
})();
