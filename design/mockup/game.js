/* The sample sorting game: a long-neck dinosaur carries number eggs to the right nest. */
const Game = (() => {
  const NUMBERS = [340, 260, 180, 410, 250, 370, 230, 160];
  const NESTS = [200, 300, 400];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (low, value, high) => Math.min(high, Math.max(low, value));
  const mix = (a, b, t) => a + (b - a) * t;
  const wait = (ms) => new Promise((done) => setTimeout(done, calm.matches ? Math.min(ms, 120) : ms));
  const nearest = (n) => Math.floor((n + 50) / 100) * 100;
  const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const starsFor = (right, total) => (right === total ? 3 : right / total >= 0.6 ? 2 : 1);

  let audio = null;
  let muted = false;
  function play(notes) {
    if (muted) return;
    try {
      audio = audio || new AudioContext();
      notes.forEach((pitch, i) => {
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        const at = audio.currentTime + i * 0.1;
        tone.type = "triangle";
        tone.frequency.value = pitch;
        gain.gain.setValueAtTime(0.16, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
        tone.connect(gain).connect(audio.destination);
        tone.start(at);
        tone.stop(at + 0.3);
      });
    } catch (error) {
      muted = true; // No sound on this device. The game never depends on it.
    }
  }

  function why(n) {
    const low = Math.floor(n / 100) * 100;
    const half = low + 50;
    if (n === half) return `${n} is exactly halfway between ${low} and ${low + 100}. Halfway rounds up.`;
    return n > half ? `${n} is past ${half}, the halfway point. So it's closer to ${low + 100}.`
      : `${n} is before ${half}, the halfway point. So it's closer to ${low}.`;
  }

  function numberLine(n) {
    const low = Math.floor(n / 100) * 100;
    const at = (v) => 24 + ((v - low) / 100) * 272;
    const ticks = Array.from({ length: 11 }, (_, i) => low + i * 10);
    const end = at(nearest(n));
    return `<svg class="line" viewBox="0 0 320 78" role="img" aria-label="Number line from ${low} to ${low + 100}, with ${n} marked">
      <path d="M24 40H296" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      ${ticks.map((v) => `<path d="M${at(v)} ${v % 50 ? 35 : 28}V${v % 50 ? 45 : 52}" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`).join("")}
      ${[low, low + 50, low + 100].map((v) => `<text x="${at(v)}" y="72" text-anchor="middle">${v}</text>`).join("")}
      <path class="hop" d="M${at(n)} 34Q${(at(n) + end) / 2} 0 ${end} 24" fill="none" stroke="var(--verm)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="${at(n)}" cy="40" r="9" fill="var(--verm)"/></svg>`;
  }

  const html = ({ title, note, exitLabel }) => `
    <section class="play">
      <header class="bar"><button class="quiet" data-exit>${exitLabel}</button><h1 tabindex="-1">${title}</h1>
        <button class="quiet" data-mute aria-pressed="false">Sound on</button></header>
      ${note ? `<p class="note">${note}</p>` : ""}
      <div class="ask" aria-live="polite"><div data-ask></div></div>
      <div class="stage" data-stage>
        ${Art.far("game")}
        <svg class="layer" data-back aria-hidden="true"></svg>
        <div class="ground">${Art.edge(1)}</div>
        <div class="targets">${NESTS.map((n) => `<button class="target" data-nest="${n}" aria-label="Nest ${n}">${Art.bowlBack()}<span class="clutch"></span>${Art.bowlFront()}<b>${n}</b></button>`).join("")}</div>
        <svg class="layer front" data-front aria-hidden="true"><path class="neck"/><path class="stripes rings"/><path class="stripes bands"/><path class="stripes beads"/><g data-held></g><g data-head>${Art.longHead()}</g><g data-burst></g></svg>
      </div>
      <ol class="count" aria-label="Progress">${NUMBERS.map(() => "<li></li>").join("")}</ol>
      <div class="result" data-result hidden></div>
    </section>`;

  function start(root, options) {
    const $ = (selector) => root.querySelector(selector);
    const stage = $("[data-stage]");
    const targets = [...root.querySelectorAll(".target")];
    const parts = { neck: $(".neck"), stripes: [...root.querySelectorAll(".stripes")], head: $("[data-head]"), held: $("[data-held]"), burst: $("[data-burst]"), back: $("[data-back]") };
    let round = { numbers: shuffle(NUMBERS), index: 0, right: 0, missed: false };
    let size = { w: 1, h: 1, s: 1, nestTop: 1, shoulder: { x: 0, y: 0 }, centres: [] };
    let head = { x: 0, y: 0, vx: 0, vy: 0, face: 1 };
    let target = { x: 0, y: 0 };
    let held = { mode: "mouth", x: 0, y: 0, grow: 1 };
    let busy = false;
    let dragging = false;
    let frame = 0;
    let running = true;

    const number = () => round.numbers[round.index];
    const rest = () => ({ x: size.w * 0.56, y: size.h * 0.2 });
    const eggScale = () => Math.max(0.86, size.s);

    function measure() {
      const box = stage.getBoundingClientRect();
      const s = clamp(0.6, Math.min(box.width / 760, box.height / 520), 1.15);
      const rects = targets.map((t) => t.getBoundingClientRect());
      const nestTop = rects[0].top - box.top;
      const body = { x: box.width * 0.28 - 150 * s, y: nestTop + 46 - 200 * s };
      size = { w: box.width, h: box.height, s, nestTop, centres: rects.map((r) => r.left - box.left + r.width / 2),
        shoulder: { x: body.x + 146 * s, y: body.y + 62 * s } };
      root.querySelectorAll(".layer").forEach((svg) => svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`));
      parts.back.innerHTML = `<g transform="translate(${body.x} ${body.y}) scale(${s})">${Art.longBody()}</g>`;
      parts.neck.setAttribute("stroke-width", 48 * s);
      parts.stripes.forEach((path, i) => path.setAttribute("stroke-width", [48, 48, 9][i] * s));
      root.style.setProperty("--s", s);
      if (!busy) target = rest();
    }

    function draw() {
      const { s, shoulder } = size;
      const low = clamp(0, (head.y - shoulder.y) / (260 * s) + 0.75, 1);
      const face = head.face;
      const reach = Math.abs(head.x - shoulder.x);
      const c1 = { x: shoulder.x + 14 * s, y: Math.min(shoulder.y, head.y) - (30 + reach * 0.1) * s };
      const c2 = { x: head.x - face * mix(130, 36, low) * s, y: head.y - mix(6, 170, low) * s };
      const d = `M${shoulder.x} ${shoulder.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${head.x} ${head.y}`;
      parts.neck.setAttribute("d", d);
      parts.stripes.forEach((path) => path.setAttribute("d", d));
      const tilt = mix(0, 32, low) * face;
      parts.head.setAttribute("transform", `translate(${head.x} ${head.y}) rotate(${tilt}) scale(${face * s} ${s})`);
      if (held.mode === "mouth") held = { ...held, x: head.x + face * 40 * s, y: head.y + 12 * s };
      const e = eggScale() * held.grow;
      parts.held.setAttribute("transform", `translate(${held.x - 50 * e} ${held.y - 4 * e}) scale(${e})`);
      parts.held.style.display = held.mode === "gone" ? "none" : "";
    }

    function tick() {
      if (!running) return;
      const pull = dragging ? 0.3 : 0.1;
      const want = target.x < size.shoulder.x - 24 * size.s ? -1 : 1;
      if (calm.matches) head = { ...target, vx: 0, vy: 0, face: want };
      else {
        const vx = (head.vx + (target.x - head.x) * pull) * 0.68;
        const vy = (head.vy + (target.y - head.y) * pull) * 0.68;
        head = { x: head.x + vx, y: head.y + vy, vx, vy, face: mix(head.face, want, 0.18) };
      }
      draw();
      frame = requestAnimationFrame(tick);
    }

    function showEgg() {
      const look = { subject: "Maths", level: "Medium", label: number() };
      parts.held.innerHTML = Art.egg(look).replace("<svg ", '<svg width="100" height="130" ');
      held = { ...held, mode: "mouth", grow: 1 };
    }

    function ask() {
      $("[data-ask]").innerHTML = `<p class="big">Where does ${number()} belong?</p>
        <p>Round it to the nearest 100. Tap a nest, or drag the egg.</p>`;
      const voice = "speechSynthesis" in window ? '<button class="quiet" data-say>Read it to me</button>' : "";
      $("[data-ask]").insertAdjacentHTML("beforeend", voice);
    }

    async function fall(toY) {
      const from = held.y;
      const steps = calm.matches ? 1 : 14;
      for (let i = 1; i <= steps; i += 1) {
        held = { ...held, mode: "free", y: from + (toY - from) * (i / steps) ** 2 };
        await new Promise(requestAnimationFrame);
      }
    }

    function burst(x, y) {
      const bits = Array.from({ length: 10 }, (_, i) => `<path style="--a:${i * 36}deg" d="M0 0C6 -9 6 -14 0 -22C-6 -14 -6 -9 0 0Z" fill="${["var(--yolk)", "var(--shell)", "var(--verm)"][i % 3]}"/>`);
      parts.burst.setAttribute("transform", `translate(${x} ${y})`);
      parts.burst.innerHTML = bits.join("");
    }

    async function choose(i) {
      if (busy || round.index >= round.numbers.length) return;
      busy = true;
      const nest = targets[i];
      const x = size.centres[i];
      const side = x < size.shoulder.x - 24 * size.s ? -1 : 1;
      target = { x: x - side * 40 * size.s, y: size.nestTop - 104 * eggScale() };
      await wait(460);
      if (!running) return;
      held = { ...held, x };
      await fall(size.nestTop - 46 * eggScale());
      if (!running) return;
      if (NESTS[i] === nearest(number())) await correct(nest, x);
      else await tryAgain(nest);
      busy = false;
    }

    async function correct(nest, x) {
      play([523, 659, 784]);
      burst(x, size.nestTop);
      nest.querySelector(".clutch").insertAdjacentHTML("beforeend", Art.egg({ subject: "Maths", level: "Medium" }));
      nest.classList.add("happy");
      held = { ...held, mode: "gone" };
      root.querySelectorAll(".count li")[round.index].className = round.missed ? "helped" : "done";
      round = { ...round, right: round.right + (round.missed ? 0 : 1), index: round.index + 1, missed: false };
      target = rest();
      await wait(620);
      nest.classList.remove("happy");
      if (!running) return;
      if (round.index < round.numbers.length) { showEgg(); ask(); } else finish();
    }

    async function tryAgain(nest) {
      play([294, 247]);
      round = { ...round, missed: true };
      nest.classList.add("no");
      $("[data-ask]").innerHTML = `<p class="big">Not quite. Have another look.</p><p>${why(number())}</p>${numberLine(number())}`;
      held = { ...held, mode: "mouth" };
      target = rest();
      await wait(480);
      nest.classList.remove("no");
    }

    function finish() {
      const total = round.numbers.length;
      const won = starsFor(round.right, total);
      root.querySelectorAll(".clutch").forEach((c) => {
        c.innerHTML = [...c.children].map(() => Art.egg({ subject: "Maths", level: "Medium", state: "hatched" })).join("");
      });
      play([523, 659, 784, 1047]);
      $(".ask").classList.add("over");
      const box = $("[data-result]");
      box.innerHTML = `${Art.stars(won)}<h2 tabindex="-1">Every egg is home!</h2><p>${round.right} of ${total} right first time</p><div class="after"></div>`;
      box.hidden = false;
      options.onFinish({ stars: won, actions: box.querySelector(".after") });
      box.querySelector("h2").focus({ preventScroll: true });
    }

    const point = (event) => {
      const box = stage.getBoundingClientRect();
      return { x: event.clientX - box.left, y: event.clientY - box.top };
    };
    stage.addEventListener("pointerdown", (event) => {
      if (busy || event.target.closest(".target")) return;
      dragging = true;
      stage.setPointerCapture(event.pointerId);
    });
    stage.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      const p = point(event);
      target = { x: p.x - head.face * 40 * size.s, y: clamp(20, p.y - 70, size.nestTop - 60) };
    });
    const release = (event) => {
      if (!dragging) return;
      dragging = false;
      const p = point(event);
      const near = size.centres.map((x, i) => [Math.abs(x - p.x), i]).sort((a, b) => a[0] - b[0])[0][1];
      if (p.y > size.h * 0.55) choose(near);
      else target = rest();
    };
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", () => { dragging = false; target = rest(); });
    targets.forEach((t, i) => t.addEventListener("click", () => choose(i)));
    root.addEventListener("click", (event) => {
      if (event.target.closest("[data-say]")) {
        speechSynthesis.cancel();
        speechSynthesis.speak(new SpeechSynthesisUtterance(`Where does ${number()} belong? Round it to the nearest 100.`));
      }
      const mute = event.target.closest("[data-mute]");
      if (mute) {
        muted = !muted;
        mute.textContent = muted ? "Sound off" : "Sound on";
        mute.setAttribute("aria-pressed", String(muted));
      }
    });

    const watch = new ResizeObserver(measure);
    watch.observe(stage);
    measure();
    head = { ...head, ...rest() };
    showEgg();
    ask();
    tick();
    return () => { running = false; cancelAnimationFrame(frame); watch.disconnect(); };
  }

  return { html, start, nearest };
})();
