/* Homepage: wires the About pedals together like a real pedalboard.
   Every pedal has its input on the right and its output on the left, at the same height.
   The chain starts at the first card, then goes top to bottom, right to left.
   Everything is measured from the page, so adding a card needs no changes here. */
(function () {
  const grid = document.querySelector(".about-grid");
  const cards = grid ? [...grid.querySelectorAll(".about-card")] : [];
  if (!cards.length) return;

  const { el, anglePlug, longPlug, jackPlug, calm, amp } = window.Cables;
  const LEFT = -1, RIGHT = 1;
  const PLUG = 17.5;   // how far the cable sits from the pedal's edge
  const REACH = 36;    // how far an angled plug reaches up or down from its jack
  let links = [];      // one per cable, in signal order

  const cssNumber = (node, name) => parseFloat(getComputedStyle(node).getPropertyValue(name)) || 0;

  // Position of a pedal, and the height of its two jacks (clear of the text and the footswitch).
  function measure(card) {
    const h = card.offsetHeight, highest = window.innerWidth <= 720 ? 172 : 186;
    const jackY = Math.max(highest, Math.min(h - 78, h * 0.56));
    card.style.setProperty("--jack-y", jackY + "px");
    return {
      card, h, jackY,
      x: card.offsetLeft, y: card.offsetTop, w: card.offsetWidth,
      right: card.offsetLeft + card.offsetWidth, bottom: card.offsetTop + h,
      tilt: cssNumber(card, "--tilt") * Math.PI / 180
    };
  }

  function chainOrder(boxes) {
    const [first, ...rest] = boxes;
    return [first, ...rest.sort((a, b) => Math.abs(a.y - b.y) > 40 ? a.y - b.y : b.x - a.x)];
  }

  function jack(box, side) {
    const dx = side * box.w / 2, dy = box.jackY - box.h / 2;
    const cos = Math.cos(box.tilt), sin = Math.sin(box.tilt);
    return {
      box, side,
      x: box.x + box.w / 2 + dx * cos - dy * sin,
      y: box.y + box.h / 2 + dx * sin + dy * cos,
      deg: box.tilt * 180 / Math.PI
    };
  }

  // Draws a cable and returns the orange signal line inside it.
  function cable(svg, d, long) {
    el("path", { d, class: long ? "cable-long" : "cable" }, svg);
    el("path", { d, class: long ? "cable-braid" : "cable-shine" }, svg);
    return el("path", { d, class: "flow", pathLength: 1000 }, svg);
  }

  // Neighbours: a short patch cable that loops up between two facing jacks.
  function loop(p, q) {
    const x1 = p.x - PLUG, x2 = q.x + PLUG, top = Math.min(p.y, q.y) - 92, mid = (x1 + x2) / 2;
    const r = Math.max(8, Math.min(27, (p.x - q.x) / 2 - 7));
    return `M${x1} ${p.y - REACH}C${x1} ${p.y - 60} ${mid + r} ${top + 26} ${mid + r} ${top}` +
           `A${r} ${r} 0 0 0 ${mid - r} ${top}C${mid - r} ${top + 26} ${x2} ${q.y - 60} ${x2} ${q.y - REACH}`;
  }
  const isNeighbour = (p, q) => q.x < p.x && p.x - q.x < 110 && Math.abs(p.y - q.y) < 60;

  /* Everything else is routed through the gaps between the pedals.
     The gaps give a small set of vertical and horizontal lines; this finds the cheapest way along them,
     where turning costs a little, crossing a cable costs more, and lying on top of one costs a lot. */
  function route(p, q, boxes, used) {
    const unique = list => [...new Set(list.map(Math.round))].sort((a, b) => a - b);
    const x1 = Math.round(p.x - PLUG), x2 = Math.round(q.x + PLUG);
    const ends = { down: Math.round(p.y + REACH), up: Math.round(p.y - REACH), fromTop: Math.round(q.y - REACH), fromBottom: Math.round(q.y + REACH) };
    const xs = unique([x1, x2, ...boxes.flatMap(b => [b.x - PLUG, b.x - 38, b.right + PLUG, b.right + 38])]);
    const ys = unique([...Object.values(ends), ...boxes.flatMap(b => [b.y - 19, b.bottom + 19])]);
    const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];   // down, right, up, left

    const hitsPedal = (ax, ay, bx, by) => boxes.some(b =>
      Math.max(ax, bx) > b.x - 8 && Math.min(ax, bx) < b.right + 8 && Math.max(ay, by) > b.y - 8 && Math.min(ay, by) < b.bottom + 8);
    const conflict = (ax, ay, bx, by) => used.reduce((sum, u) => {
      const vertical = ax === bx, uVertical = u[0] === u[2];
      const [lo, hi] = vertical ? [Math.min(ay, by), Math.max(ay, by)] : [Math.min(ax, bx), Math.max(ax, bx)];
      const along = vertical ? [u[1], u[3]] : [u[0], u[2]], across = vertical ? [u[0], u[2]] : [u[1], u[3]];
      const at = vertical ? ax : ay, uLo = Math.min(...along), uHi = Math.max(...along);
      if (vertical === uVertical) return sum + (Math.abs(across[0] - at) < 14 && uHi > lo + 1 && uLo < hi - 1 ? 2000 : 0);
      return sum + (Math.min(...across) < at && Math.max(...across) > at && uLo > lo && uLo <= hi ? 260 : 0);
    }, 0);

    const key = (i, j, d) => (i * ys.length + j) * 4 + d;
    const best = new Map(), open = [];
    const visit = (i, j, d, cost, from) => {
      const k = key(i, j, d);
      if (best.has(k) && best.get(k).cost <= cost) return;
      const node = { i, j, d, cost, from };
      best.set(k, node);
      open.push(node);
    };
    visit(xs.indexOf(x1), ys.indexOf(ends.down), 0, 0, null);
    visit(xs.indexOf(x1), ys.indexOf(ends.up), 2, 0, null);

    while (open.length) {
      let next = 0;
      for (let n = 1; n < open.length; n++) if (open[n].cost < open[next].cost) next = n;
      const node = open.splice(next, 1)[0];
      if (best.get(key(node.i, node.j, node.d)) !== node) continue;
      const x = xs[node.i], y = ys[node.j];
      if (x === x2 && ((node.d === 0 && y === ends.fromTop) || (node.d === 2 && y === ends.fromBottom))) {
        const points = [];
        for (let n = node; n; n = n.from) points.unshift([xs[n.i], ys[n.j]]);
        return { points, pUp: points[0][1] === ends.up, qUp: node.d === 0 };
      }
      DIRS.forEach(([dx, dy], d) => {
        const i = node.i + dx, j = node.j + dy;
        if ((d + 2) % 4 === node.d || i < 0 || j < 0 || i >= xs.length || j >= ys.length) return;
        if (hitsPedal(x, y, xs[i], ys[j])) return;
        visit(i, j, d, node.cost + Math.abs(xs[i] - x) + Math.abs(ys[j] - y) + (d === node.d ? 0 : 45) + conflict(x, y, xs[i], ys[j]), node);
      });
    }
    return { points: [[x1, ends.down], [x2, ends.fromTop]], pUp: false, qUp: true };   // no way through: straight line
  }

  // Turns corner points into a path with rounded bends.
  function rounded(points) {
    const p = points.filter((c, i) => {
      const a = points[i - 1], b = points[i + 1];
      return !a || !b || !((a[0] === c[0] && c[0] === b[0]) || (a[1] === c[1] && c[1] === b[1]));
    });
    let d = `M${p[0]}`;
    for (let i = 1; i < p.length - 1; i++) {
      const [a, c, b] = [p[i - 1], p[i], p[i + 1]];
      const inLength = Math.hypot(c[0] - a[0], c[1] - a[1]), outLength = Math.hypot(b[0] - c[0], b[1] - c[1]);
      const r = Math.min(18, inLength / 2, outLength / 2);
      const toward = (from, to, length) => [from[0] + (to[0] - from[0]) * r / length, from[1] + (to[1] - from[1]) * r / length];
      d += `L${toward(c, a, inLength)}Q${c} ${toward(c, b, outLength)}`;
    }
    return d + `L${p[p.length - 1]}`;
  }

  const plugLength = room => (room < 50 ? 8 : Math.min(30, room * 0.4));

  function draw() {
    const wasOn = links.map(link => link.on);
    document.querySelectorAll(".chain-svg").forEach(node => node.remove());
    links = [];

    const boxes = chainOrder(cards.map(measure));
    const gridLeft = grid.getBoundingClientRect().left;
    const screenLeft = -gridLeft, screenRight = document.documentElement.clientWidth - gridLeft;
    const svg = el("svg", { class: "chain-svg", "aria-hidden": "true" }, grid);
    const ins = boxes.map(b => jack(b, RIGHT)), outs = boxes.map(b => jack(b, LEFT));

    // Cables already placed, as straight pieces [x1, y1, x2, y2]. The plugs go in first, so cables avoid them.
    const used = [...ins, ...outs].map(j => {
      const x = Math.round(j.x + j.side * PLUG);
      return [x, j.y - REACH + 2, x, j.y + REACH - 2];
    });
    outs.slice(0, -1).forEach((p, i) => {   // keep other cables out of the loops between neighbours
      const q = ins[i + 1];
      if (!isNeighbour(p, q)) return;
      const mid = (p.x + q.x) / 2, top = Math.min(p.y, q.y) - 130;
      [mid - 12, mid + 12].forEach(x => used.push([x, top, x, p.y + REACH]));
    });
    const remember = points => points.slice(1).forEach((c, i) => used.push([...points[i], ...c]));

    // 1. From the guitar: in from the right edge of the screen, into the first pedal
    const first = ins[0], blocked = boxes.some(b => b.x > first.x && b.y < first.y && b.bottom > first.y);
    let length, start, edge = screenRight + 24, d;
    if (blocked) {   // another pedal is in the way: come over the top and drop into the gap
      const x = Math.round(first.x + PLUG), top = Math.min(...boxes.map(b => b.y)) - 31;
      const points = [[edge, top], [x, top], [x, first.y - REACH]];
      remember(points);
      d = rounded(points);
    } else {
      length = plugLength(screenRight - first.x);
      start = first.x + length + 9;
      d = `M${edge} ${first.y - 40}C${start + (edge - start) * 0.5} ${first.y - 34} ${start + (edge - start) * 0.55} ${first.y} ${start} ${first.y}`;
    }
    links.push({ to: boxes[0].card, flow: cable(svg, d, true) });
    if (blocked) anglePlug(svg, first, true); else longPlug(svg, first, length);

    // 2. Pedal to pedal
    for (let i = 1; i < boxes.length; i++) {
      const p = outs[i - 1], q = ins[i];
      let c;
      if (isNeighbour(p, q)) c = { d: loop(p, q), pUp: true, qUp: true };
      else {
        c = route(p, q, boxes, used);
        remember(c.points);
        c.d = rounded(c.points);
      }
      links.push({ to: boxes[i].card, flow: cable(svg, c.d) });
      anglePlug(svg, p, c.pUp);
      anglePlug(svg, q, c.qUp);
    }

    // 3. The last pedal: out through the left edge of the screen...
    const last = outs[outs.length - 1];
    length = plugLength(last.x - screenLeft); start = last.x - length - 9; edge = screenLeft - 24;
    links.push({
      flow: cable(svg, `M${start} ${last.y}C${start + (edge - start) * 0.55} ${last.y} ` +
                       `${start + (edge - start) * 0.5} ${last.y + 34} ${edge} ${last.y + 40}`, true)
    });
    longPlug(svg, last, length);

    // ...and back in lower down, into the top of the amp
    if (amp) {
      const ampSvg = el("svg", { class: "chain-svg amp-cable", "aria-hidden": "true" }, amp);
      const x = Math.min(190, amp.offsetWidth * 0.22), from = -amp.getBoundingClientRect().left - 24;
      amp.style.setProperty("--jack", x + "px");
      links.push({
        to: amp, isAmp: true,
        flow: cable(ampSvg, `M${from} -128C${from + (x - from) * 0.45} -150 ${x} -150 ${x} -44`, true)
      });
      jackPlug(ampSvg, true).setAttribute("transform", `translate(${x} -37)`);
    }

    // After a resize, keep whatever was already lit
    links.forEach((link, i) => {
      if (!wasOn[i]) return;
      link.on = true;
      link.flow.style.transition = "none";
      link.flow.classList.add("lit");
      link.flow.getBoundingClientRect();
      link.flow.style.transition = "";
      if (link.to) link.to.classList.add("on");
    });
    power();
  }

  // Sends the signal down the chain once the board is in view, then to the amp when that is in view.
  function power() {
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const board = grid.getBoundingClientRect();
    const boardSeen = calm || atEnd || board.top + board.height * 0.15 < window.innerHeight * 0.85;
    const ampSeen = calm || atEnd || (amp && amp.getBoundingClientRect().top < window.innerHeight * 0.85);
    let delay = 0;

    links.forEach(link => {
      const on = link.isAmp ? Boolean(boardSeen && ampSeen) : boardSeen;
      if (on === Boolean(link.on)) return;
      link.on = on;
      clearTimeout(link.timer);
      const wait = on && !calm ? delay : 0;
      link.flow.style.transitionDelay = wait + "ms";
      link.flow.classList.toggle("lit", on);
      if (link.to && on) link.timer = setTimeout(() => link.to.classList.add("on"), calm ? 0 : wait + 430);
      if (link.to && !on) link.to.classList.remove("on");
      if (on) delay += 430;
    });
  }

  window.addEventListener("scroll", power, { passive: true });
  if ("ResizeObserver" in window) new ResizeObserver(draw).observe(grid);
  window.addEventListener("resize", draw);
  if (document.fonts) document.fonts.ready.then(draw);
  draw();
})();
