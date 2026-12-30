/* Homepage banner: an oscilloscope screen that receives a message.
   The wave is BPSK, the simplest digital modulation: a 1 is the same wave as a 0, upside down.
   Change data-message on the canvas in index.md to send something else (plain letters, no accents). */
(function () {
  const canvas = document.querySelector(".scope-banner canvas");
  if (!canvas) return;

  const hero = canvas.closest(".hero");
  const portrait = hero.querySelector(".portrait");
  const byteText = hero.querySelector(".readout .byte");
  const slotList = hero.querySelector(".readout .slots");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // The message as bits: each letter is 8 bits of ASCII
  const message = canvas.dataset.message || "JOSE";
  const bits = [...message].flatMap(letter => letter.charCodeAt(0).toString(2).padStart(8, "0").split("").map(Number));
  const bitAt = k => bits[((k % bits.length) + bits.length) % bits.length];
  const slots = [...message].map(letter => {
    const slot = document.createElement("i");
    slot.textContent = letter;
    slotList.append(slot);
    return slot;
  });

  // Touch screens have no hover: a tap switches between the dots and the photo
  if (window.matchMedia("(hover: none)").matches) {
    portrait.addEventListener("click", () => portrait.classList.toggle("show-photo"));
  }

  // The wave gets a little taller around the mouse
  let mouseX = 0.5, inside = 0, nearness = 0;
  hero.addEventListener("pointermove", e => {
    const box = canvas.getBoundingClientRect();
    mouseX = (e.clientX - box.left) / box.width;
    inside = 1;
  });
  hero.addEventListener("pointerleave", () => { inside = 0; });

  let started = null, shown = "";

  function draw(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight, ratio = Math.min(2, window.devicePixelRatio || 1);
    if (started === null) started = now;
    const seconds = (now - started) / 1000;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, w, h);

    // graticule
    const grid = Math.max(38, Math.min(84, w / 14));
    c.lineWidth = 1;
    c.strokeStyle = "rgba(236,233,224,.075)";
    c.beginPath();
    for (let x = (w / 2) % grid; x < w; x += grid) { c.moveTo(x, 0); c.lineTo(x, h); }
    for (let y = (h / 2) % grid; y < h; y += grid) { c.moveTo(0, y); c.lineTo(w, y); }
    c.stroke();

    // sizes
    const small = w <= 720;
    const middle = h * (small ? 0.405 : 0.74);             // height of the wave on the screen
    const bitWidth = small ? 48 : 68;
    const height = small ? 15 : Math.min(28, h * 0.045);
    const readAt = small ? w * 0.5 : Math.max(64, (w - 1180) / 2 + 64) + Math.min(430, w * 0.36);   // the reading line
    const travelled = calm ? bits.length * bitWidth : seconds * 105 - bitWidth * 1.5;

    // the wave: bright once it has been read, dim before
    nearness += (inside - nearness) * 0.05;
    const points = [];
    for (let x = 0; x <= w; x += 1.5) {
      const position = (x - readAt + travelled) / bitWidth, k = Math.floor(position);
      const flip = bitAt(k) ? -1 : 1;
      const near = calm ? 0 : Math.exp(-Math.pow((x / w - mouseX) / 0.08, 2)) * nearness;
      points.push([x, middle - Math.sin((position - k) * Math.PI * 4) * flip * height * (1 + near * 0.7)]);
    }
    const trace = (part, strength) => [[9, 0.1], [4.5, 0.22], [1.9, 1]].forEach(([width, alpha]) => {
      c.lineWidth = width;
      c.lineJoin = "round";
      c.strokeStyle = `rgba(232,146,63,${alpha * strength})`;
      c.beginPath();
      part.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    });
    trace(points.filter(p => p[0] <= readAt), 1);
    trace(points.filter(p => p[0] >= readAt), 0.5);

    // one bit under each piece of wave
    c.textAlign = "center";
    c.font = `${small ? 12 : 14}px 'JetBrains Mono', monospace`;
    const firstBit = Math.floor((travelled - readAt) / bitWidth) - 1;
    for (let k = firstBit; k < (w - readAt + travelled) / bitWidth + 1; k++) {
      if (k < 0 && !calm) continue;                        // nothing was sent before the start
      const x = readAt + (k + 0.5) * bitWidth - travelled;
      c.fillStyle = x + bitWidth / 2 <= readAt ? "#FFD9A8" : "rgba(236,233,224,.38)";
      c.fillText(bitAt(k), x, middle + height + (small ? 17 : 26));
    }

    // reading line
    c.strokeStyle = "rgba(255,241,220,.55)";
    c.lineWidth = 1;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(readAt + 0.5, middle - height - 20);
    c.lineTo(readAt + 0.5, middle + height + (small ? 20 : 34));
    c.stroke();
    c.setLineDash([]);

    // readout: the bits of the current letter, and the letters so far
    const total = Math.max(0, Math.floor(travelled / bitWidth + 0.001));
    const received = total > 0 && total % bits.length === 0 ? bits.length : total % bits.length;
    const complete = Math.floor(received / 8), rest = received % 8;
    const start = rest ? complete * 8 : Math.max(0, complete - 1) * 8;
    const letters = total > bits.length && received < 6 ? slots.length : complete;   // keep the finished word up for a moment
    const text = bits.slice(start, received).join("");
    if (text + letters !== shown) {
      shown = text + letters;
      byteText.textContent = text;
      slots.forEach((slot, i) => slot.classList.toggle("got", i < letters));
    }
  }

  if (calm) {
    const still = () => draw(performance.now());
    still();
    window.addEventListener("resize", still);
    if (document.fonts) document.fonts.ready.then(still);
    return;
  }
  // only animate while the banner is on screen
  let running = false;
  function loop(now) {
    if (!running) return;
    draw(now);
    requestAnimationFrame(loop);
  }
  const run = on => {
    if (on && !running) { running = true; requestAnimationFrame(loop); }
    if (!on) running = false;
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => run(entries[entries.length - 1].isIntersecting)).observe(hero);
  } else run(true);
})();
