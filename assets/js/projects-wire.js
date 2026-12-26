/* Projects page: a cable that sways, carries a signal as you scroll, lights an LED at each project
   and plugs into the amp. Hovering an entry opens it (on touch: tap to open, tap again to go in). */
(function () {
  const wire = document.querySelector(".wire");
  const stops = wire ? [...wire.querySelectorAll(".stop")] : [];
  if (!stops.length) return;

  const { el, jackPlug, calm, amp } = window.Cables;
  const touch = window.matchMedia("(hover: none)").matches;
  wire.classList.add("is-live");

  /* ---- opening entries ---- */
  function open(stop) {
    stops.forEach(s => s.classList.toggle("open", s === stop));
    wire.classList.toggle("has-open", Boolean(stop));
    if (touch) measure();
  }
  stops.forEach(stop => {
    if (touch) {
      stop.addEventListener("click", e => {
        if (!stop.classList.contains("open")) { e.preventDefault(); open(stop); }
      });
    } else {
      stop.addEventListener("mouseenter", () => open(stop));
      stop.addEventListener("mouseleave", () => open(null));
      stop.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) open(stop); });
      stop.addEventListener("focusout", () => open(null));
    }
  });

  /* ---- drawing, once ---- */
  const svg = el("svg", { class: "wire-svg", "aria-hidden": "true" });
  wire.prepend(svg);
  const line = (stroke, width) => el("path", { stroke, "stroke-width": width, pathLength: 1000 }, svg);
  const cable = line("var(--cable)", 9);
  const shine = line("var(--cable-shine)", 1.5);
  const signal = line("var(--signal)", 3);
  const pulse = line("#FFE3BD", 3.4);
  shine.setAttribute("transform", "translate(-2 0)");
  signal.style.strokeDasharray = "1000 1000";
  pulse.style.strokeDasharray = "16 1984";
  const topPlug = jackPlug(svg, false), endPlug = jackPlug(svg, true);

  const nodes = stops.map(stop => {
    const color = [...stop.classList].find(c => c.startsWith("pedal--")) || "";
    const g = el("g", { class: color }, svg);
    const ring = el("circle", { r: 13, class: "node-ring" }, g);
    const body = el("g", {}, g);
    el("circle", { r: 12, class: "node-edge" }, body);
    el("circle", { r: 9, class: "node-face" }, body);
    const led = el("circle", { r: 4, class: "node-led" }, body);
    return { g, ring, body, led, lean: { x: 0, v: 0 }, size: { x: 1, v: 0 }, litAt: -9 };
  });

  /* ---- positions, on load and resize ---- */
  let centre, swing, narrow, ys = [];
  function measure() {
    const width = wire.offsetWidth, height = wire.offsetHeight;
    narrow = window.innerWidth <= 720 || touch;
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    centre = narrow ? 30 : (width - 180) / 2.15 + 90;
    swing = narrow ? 11 : 46;
    ys = [68, ...stops.map(s => s.offsetTop + (narrow ? Math.min(80, s.offsetHeight / 2) : s.offsetHeight / 2)), height - 37];
    if (amp) amp.style.setProperty("--jack", centre + wire.getBoundingClientRect().left - amp.getBoundingClientRect().left + "px");
  }

  /* ---- every frame ---- */
  function ease(s, target, stiffness, damping, dt) {
    s.v += ((target - s.x) * stiffness - s.v * damping) * dt;
    s.x += s.v * dt;
  }
  let lastScroll = window.scrollY, push = 0, before = 0, reached = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const t = now / 1000, dt = Math.min(0.03, t - before || 0.016), n = stops.length;
    before = t;
    push += (Math.max(-60, Math.min(60, window.scrollY - lastScroll)) * 0.9 - push) * 0.12;   // faster scroll, bigger swing
    lastScroll = window.scrollY;

    // points the cable passes through: top plug, each project, amp
    const points = [[centre, ys[0]]];
    stops.forEach((stop, i) => {
      const node = nodes[i], isOpen = stop.classList.contains("open");
      ease(node.lean, isOpen ? (narrow ? -3 : -14) : 0, 90, 20, dt);
      ease(node.size, isOpen ? 1.25 : 1, 120, 23, dt);
      const offset = (i % 2 ? 1 : -1) * (narrow ? 3 : 12);
      points.push([centre + offset + node.lean.x, ys[i + 1]]);
    });
    points.push([centre, ys[n + 1]]);

    let d = `M${points[0]}`;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], bend = (b[1] - a[1]) * 0.4;
      const sway = calm ? 0 : Math.sin(t * 1.1 + i * 1.7) * 0.13 * swing + push * (narrow ? 0.12 : 0.55);
      const side = (i % 2 ? 1 : -1) * swing + sway;
      d += `C${a[0] + side} ${a[1] + bend} ${b[0] + side} ${b[1] - bend} ${b}`;
    }
    [cable, shine, signal, pulse].forEach(path => path.setAttribute("d", d));
    topPlug.setAttribute("transform", `translate(${points[0]})`);
    endPlug.setAttribute("transform", `translate(${points[n + 1]})`);

    // how far the signal has got: 0 = top plug, 1 = first project, ... n + 1 = amp
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const y = calm || atEnd ? Infinity : window.innerHeight * 0.72 - wire.getBoundingClientRect().top;
    let target = 0;
    if (y >= ys[n + 1]) target = n + 1;
    else if (y > ys[0]) {
      let i = 1;
      while (y > ys[i]) i++;
      target = i - 1 + (y - ys[i - 1]) / (ys[i] - ys[i - 1]);
    }
    reached += (target - reached) * (calm ? 1 : Math.min(1, dt * 7));

    const seg = Math.min(n, Math.floor(reached));
    const lit = (ys[seg] + (ys[seg + 1] - ys[seg]) * (reached - seg) - ys[0]) / (ys[n + 1] - ys[0]) * 1000;
    signal.style.strokeDashoffset = 1000 - lit;
    signal.style.opacity = lit > 2 ? 1 : 0;
    const pulseAt = (t * 170) % 1300;
    pulse.style.strokeDashoffset = -pulseAt;
    pulse.style.opacity = !calm && pulseAt < lit - 18 ? 1 : 0;
    if (amp) amp.classList.toggle("on", reached > n + 0.93);

    nodes.forEach((node, i) => {
      const stop = stops[i], on = reached >= i + 0.97, isOpen = stop.classList.contains("open");
      if (on && !stop.classList.contains("lit")) node.litAt = t;
      stop.classList.toggle("lit", on);
      const age = (t - node.litAt) / 0.7;
      node.ring.style.opacity = !calm && age < 1 ? 1 - age : 0;
      node.ring.setAttribute("r", 13 + Math.min(1, age) * 30);
      node.g.setAttribute("transform", `translate(${points[i + 1]})`);
      node.body.setAttribute("transform", `scale(${node.size.x})`);
      node.led.classList.toggle("on", on || isOpen);
    });
  }

  measure();
  window.addEventListener("resize", measure);
  if (document.fonts) document.fonts.ready.then(measure);
  if ("ResizeObserver" in window) new ResizeObserver(measure).observe(wire);
  requestAnimationFrame(frame);
})();
