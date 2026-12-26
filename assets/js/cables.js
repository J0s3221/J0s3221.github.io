/* Shared drawing helpers for the pedal chain and the projects cable, plus the amp's on/off switch. */
window.Cables = (function () {
  const NS = "http://www.w3.org/2000/svg";
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const amp = document.querySelector(".amp");

  // Create an SVG element: el("rect", { x: 0 }, parent)
  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    if (parent) parent.append(node);
    return node;
  }

  function rect(g, x, y, width, height, rx, fill) {
    return el("rect", { x, y, width, height, rx, fill }, g);
  }

  // Angled metal plug on a pedal's side. side: -1 left, 1 right. up: cable leaves upwards.
  function anglePlug(svg, p, up) {
    const g = el("g", { transform: `translate(${p.x} ${p.y}) rotate(${p.deg}) scale(${p.side} ${up ? -1 : 1})` }, svg);
    rect(g, -6, -9, 11, 18, 2, "var(--metal-dark)");
    rect(g, 4, -5, 8, 10, 1, "var(--metal)");
    rect(g, 10, -11, 15, 41, 6, "var(--metal)");
    rect(g, 12.5, -8, 3.5, 34, 2, "var(--metal-light)");
    el("circle", { cx: 19, cy: 0, r: 2.6, fill: "var(--metal-dark)" }, g);
    rect(g, 12, 28, 11, 9, 2, "var(--cable)");
  }

  // Straight red plug for the long cables that leave the screen.
  function longPlug(svg, p, length) {
    const g = el("g", { transform: `translate(${p.x} ${p.y}) scale(${p.side} 1)` }, svg);
    rect(g, -6, -9, 11, 18, 2, "var(--metal-dark)");
    rect(g, 4, -7.5, length, 15, 3, "var(--cable-long)");
    rect(g, 6, -5, length - 4, 2.5, 1, "rgba(255,255,255,.3)");
    rect(g, 3 + length, -5, 8, 10, 2, "var(--cable)");
  }

  // Jack plug seen from the side: at the top of the projects cable, and going into the amp.
  function jackPlug(svg, pointsDown) {
    const g = el("g", {}, svg);
    const r = el("g", pointsDown ? { transform: "rotate(180)" } : {}, g);
    rect(r, -4, -62, 8, 26, 3, "var(--metal)");
    rect(r, -4, -52, 8, 2, 0, "var(--cable)");
    rect(r, -9, -37, 18, 7, 1.5, "var(--metal-dark)");
    rect(r, -8, -30, 16, 26, 3, "var(--metal)");
    rect(r, -5.5, -5, 11, 12, 3, "var(--cable)");
    return g;
  }

  // Pages without a cable: the amp simply switches on when you scroll to it.
  const hasCable = document.querySelector(".about-card, .stop");
  if (amp && !hasCable) {
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        entries => entries.forEach(e => amp.classList.toggle("on", e.isIntersecting)),
        { threshold: 0.9 }
      ).observe(amp);
    } else {
      amp.classList.add("on");
    }
  }
  if (amp && hasCable) amp.classList.add("has-cable");

  return { el, anglePlug, longPlug, jackPlug, calm, amp };
})();
