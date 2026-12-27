/* The screens around the game: parent home, make a game, and the child's valley. */
{
  const app = document.getElementById("app");
  const toastBox = document.getElementById("toast");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wait = (ms) => new Promise((done) => setTimeout(done, calm.matches ? Math.min(ms, 150) : ms));
  const safe = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const SCREENS = ["home", "make", "child", "game"];
  const MARKS = { new: ["whole", "Not practised yet"], some: ["cracked", "Practising"], well: ["hatched", "Doing well"] };
  const BLANK = { subject: "Maths", child: "aina", level: "Medium", way: "whatever fits best", picked: [], idea: "" };

  let state = {
    games: GAMES, nest: "aina", open: null, child: "aina",
    draft: BLANK, word: null, list: false, phase: "write", madeId: null, playing: { id: "g1", as: "child" },
  };
  let stopGame = () => {};
  let toastTimer = 0;

  const set = (change) => { state = { ...state, ...change }; };
  const game = (id) => state.games.find((g) => g.id === id);
  const eggState = (g, child) => (!g.plays[child] ? "whole" : g.stars[child] === 3 ? "hatched" : "cracked");
  const inNest = (child) => state.games.filter((g) => g.nests.includes(child));
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function toast(text) {
    toastBox.textContent = text;
    toastBox.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastBox.classList.remove("show"), 4200);
  }

  /* ---------- Parent home ---------- */
  function nestButton(id) {
    const child = CHILDREN[id];
    const games = inNest(id);
    return `<button class="nest" data-nest="${id}" aria-pressed="${state.nest === id}">
      ${Art[child.dino]()}<span class="hold">${Art.bowlBack()}<span class="clutch">${games.slice(-4).map((g) => Art.egg({ ...g, state: eggState(g, id) })).join("")}</span>${Art.bowlFront()}</span>
      <span class="sign"><b>${child.name}</b> Year ${child.year}, ${plural(games.length, "game")}</span></button>`;
  }

  function shareChoices(g) {
    return `<div class="choices"><button data-play="${g.id}">Play it</button>
      ${Object.entries(CHILDREN).map(([id, c]) => `<button class="light" data-share="${id}" data-id="${g.id}">Put in ${c.name}'s nest</button>`).join("")}
      <button class="light" data-share="both" data-id="${g.id}">Put in both nests</button></div>`;
  }

  function waitingEggs() {
    const games = state.games.filter((g) => !g.nests.length);
    if (!games.length) return "<p>Every game is in a nest. Make a new one whenever you like.</p>";
    return `<p>Only you can see these. Drag an egg into a nest to share it, or tap it.</p>
      <ul class="row">${games.map((g) => `<li><button class="eggbtn" data-wait="${g.id}" aria-expanded="${state.open === g.id}">${Art.egg(g)}<b>${safe(g.title)}</b><span>${g.subject}, ${g.level}</span></button></li>`).join("")}</ul>
      ${games.filter((g) => g.id === state.open).map(shareChoices).join("")}`;
  }

  function nestGames() {
    const id = state.nest;
    const name = CHILDREN[id].name;
    return `<h2>In ${name}'s nest</h2><ul class="layers">${inNest(id).map((g) => `<li>${Art.egg({ ...g, state: eggState(g, id) })}
      <div><b>${safe(g.title)}</b><span>${g.subject}, ${g.level}</span></div>
      <div class="best">${g.plays[id] ? `${Art.stars(g.stars[id])}<span>Played ${plural(g.plays[id], "time")}</span>` : "<span>Not played yet</span>"}</div>
      <div class="acts"><button class="light" data-play="${g.id}" aria-label="Play ${safe(g.title)}">Play</button><button class="ghost" data-take="${g.id}" aria-label="Take ${safe(g.title)} out of the nest">Take out</button></div></li>`).join("")}</ul>`;
  }

  const home = () => `<section class="home">
    <div class="sky">${Art.far("nests")}<header class="bar"><span class="logo">Learnosaur</span><button class="quiet" data-go="child">Children's area</button></header>
      <h1 tabindex="-1">What will they play next?</h1>
      <div class="nests">${nestButton("aina")}
        <button class="blank" data-go="make">${Art.egg()}<span>Make a game</span></button>${nestButton("danish")}</div>${Art.frond(Art.C.ink, Art.C.yolk)}${Art.frond(Art.C.wine, Art.C.pink)}</div>
    <section class="land one">${Art.edge(0)}<div class="wrap split"><h2>Waiting for a nest</h2>${waitingEggs()}</div></section>
    <section class="land soil">${Art.edge(1)}<div class="wrap">${nestGames()}</div></section></section>`;

  function share(id, to) {
    const g = game(id);
    const nests = to === "both" ? Object.keys(CHILDREN) : [...new Set([...g.nests, to])];
    set({ games: state.games.map((x) => (x.id === id ? { ...x, nests } : x)), open: null, nest: to === "both" ? state.nest : to });
    const other = nests.map((n) => CHILDREN[n]).find((c) => c.year !== g.year);
    const who = to === "both" ? "both nests" : `${CHILDREN[to].name}'s nest`;
    toast(`${g.title} is in ${who}.${other ? ` It's Year ${g.year} work, and ${other.name} is in Year ${other.year}.` : ""}`);
  }

  /* ---------- Make a game ---------- */
  const objectives = () => OBJECTIVES[`${state.draft.subject} ${CHILDREN[state.draft.child].year}`] || [];
  const objective = (code) => objectives().flatMap(([, items]) => items).find((o) => o.code === code);
  const OPTIONS = {
    subject: () => Object.keys(Art.SUBJECTS).map((s) => [s, s]),
    child: () => Object.entries(CHILDREN).map(([id, c]) => [id, `${c.name}, Year ${c.year}`]),
    level: () => LEVELS.map((l) => [l, l]),
    way: () => Object.keys(WAYS).map((w) => [w, w]),
  };
  const word = (name, text) => `<button class="word" data-word="${name}" aria-expanded="${state.word === name}">${text}${Art.chevron()}</button>`;

  function tray() {
    if (!state.word) return "";
    return `<div class="tray" role="group" aria-label="Choose">${OPTIONS[state.word]().map(([value, text]) => `<button data-set="${safe(value)}" aria-pressed="${state.draft[state.word] === value}">${text}</button>`).join("")}</div>`;
  }

  function objectiveList() {
    const child = CHILDREN[state.draft.child];
    const groups = objectives();
    if (!groups.length) return `<p>The mockup has no Year ${child.year} ${state.draft.subject} list yet. You can still write your own idea below.</p>`;
    return groups.map(([topic, items]) => `<fieldset><legend>${topic}</legend>${items.map((o) => {
      if (o.mark === "together") return `<p class="goal off"><span class="pip"></span><span>${o.text}<small>Best done together, away from the screen</small></span></p>`;
      const [shell, says] = MARKS[o.mark];
      return `<label class="goal"><input type="checkbox" id="o-${o.code}" value="${o.code}" ${state.draft.picked.includes(o.code) ? "checked" : ""}><span class="pip">${Art.egg({ subject: state.draft.subject, level: "Easy", state: shell })}</span><span>${o.text}<small>${says}</small></span></label>`;
    }).join("")}</fieldset>`).join("");
  }

  const writing = () => {
    const d = state.draft;
    const child = CHILDREN[d.child];
    const picked = d.picked.map(objective).filter(Boolean);
    return `<div class="say"><h1 class="sr" tabindex="-1">Make a game</h1>
      <p class="sentence">Make a ${word("subject", d.subject)} game for ${word("child", child.name)} at ${word("level", d.level)} level, played by ${word("way", d.way)}</p>${tray()}
      <div class="part"><button class="quiet wide" data-list aria-expanded="${state.list}">${picked.length ? `Practising: ${picked.map((o) => o.text).join("; ")}` : `Pick what to practise from Year ${child.year} ${d.subject}`}${Art.chevron()}</button>
        <p class="hint">${picked.length ? `${picked.length} of 3 picked. Tap to change.` : "You can skip this. We'll find the closest match."}</p>
        ${state.list ? `<div class="goals">${objectiveList()}</div>` : ""}</div>
      <div class="part"><div class="askrow"><label class="ask-label" for="idea">What should it be about?</label><button class="light" data-suggest>Suggest a prompt</button></div>
        <textarea id="idea" rows="4" placeholder="For example: rounding numbers, with a dinosaur who collects eggs">${safe(d.idea)}</textarea></div></div>`;
  };

  const STEPS = ["Choosing the best way to play", "Writing 8 questions", "Checking every answer"];
  const building = () => `<div class="center"><h1 tabindex="-1">Making your game</h1><ol class="steps" aria-live="polite">${STEPS.map((s) => `<li>${s}</li>`).join("")}</ol>
    <p class="hint">In the real app this takes about a minute.</p></div>`;
  const ready = () => {
    const g = game(state.madeId);
    return `<div class="center"><h1 tabindex="-1">${safe(g.title)} is ready</h1><p>${g.kind}, 8 questions. Every answer has been checked.</p><p class="hint">It practises: ${g.goal}</p></div>`;
  };

  const make = () => {
    const d = state.draft;
    const body = { write: writing, build: building, ready }[state.phase]();
    const action = {
      write: '<button class="main" data-build>Make this game</button><span class="left">7 games left today</span>',
      build: "",
      ready: `<button class="main" data-play="${state.madeId}">Play it first</button><button class="light" data-go="home">Share it later</button>`,
    }[state.phase];
    return `<section class="make ${state.phase}"><header class="bar"><button class="quiet" data-go="home">Back to nests</button><span class="logo">Learnosaur</span></header>
      <div class="desk">${body}</div>
      <div class="land one dock">${Art.edge(0)}<div class="wrap"><div class="do">${action}</div><div class="bigegg" data-hero>${Art.egg({ subject: d.subject, level: d.level })}</div></div></div></section>`;
  };

  function suggestion() {
    const d = state.draft;
    const goals = d.picked.map(objective).filter(Boolean).map((o) => o.text.charAt(0).toLowerCase() + o.text.slice(1));
    const about = goals.length ? goals.join(", and ") : { Maths: "round 3-digit numbers to the nearest 100", Science: "sort solids, liquids and gases", English: "put words in alphabetical order", Computing: "put the steps of a program in order", Humanities: "sort places near home and far away" }[d.subject];
    const feel = { Easy: "Keep it gentle, with plenty of easy wins first.", Medium: "Start easy, then mix in a few tricky ones.", Advanced: "Include the tricky cases that often catch people out." }[d.level];
    return `A ${d.subject} game where players ${about}. ${feel} Use a dinosaur story.`;
  }

  async function typeIdea(text) {
    set({ draft: { ...state.draft, idea: text } });
    const box = document.getElementById("idea");
    for (let i = calm.matches ? text.length : 0; i <= text.length; i += 3) {
      if (!box.isConnected) return;
      box.value = text.slice(0, i);
      await new Promise(requestAnimationFrame);
    }
    box.value = text;
    box.focus();
  }

  async function build() {
    const d = state.draft;
    if (!d.idea.trim()) {
      toast("Write what the game should be about, or tap Suggest a prompt.");
      document.getElementById("idea").focus();
      return;
    }
    const goals = d.picked.map(objective).filter(Boolean);
    const first = goals[0] || objectives().flatMap(([, items]) => items).find((o) => o.mark === "new");
    set({ phase: "build", word: null, list: false });
    show("make");
    const items = app.querySelectorAll(".steps li");
    for (const item of items) {
      item.className = "now";
      await wait(1300);
      if (!item.isConnected) return;
      item.className = "ok";
    }
    const id = `g${state.games.length + 1}`;
    const way = WAYS[d.way] || first?.way || "sorting";
    const made = { id, title: first?.title || `${d.subject} trail`, subject: d.subject, level: d.level, year: CHILDREN[d.child].year, nests: [], plays: {}, stars: {},
      kind: `A ${way} game`, goal: (goals.length ? goals : [first]).filter(Boolean).map((o) => o.text).join("; ") || "the closest objective, which you can change" };
    set({ games: [...state.games, made], madeId: id, phase: "ready" });
    show("make");
  }

  /* ---------- The child's valley ---------- */
  const child = () => {
    const id = state.child;
    const me = CHILDREN[id];
    const games = [...inNest(id)].sort((a, b) => (a.plays[id] ? 1 : 0) - (b.plays[id] ? 1 : 0));
    const total = games.reduce((sum, g) => sum + (g.stars[id] || 0), 0);
    const shelves = [games.slice(0, 2), ...Array.from({ length: Math.ceil(Math.max(0, games.length - 2) / 3) }, (_, i) => games.slice(2 + i * 3, 5 + i * 3))];
    return `<section class="valley"><div class="sky">${Art.far()}
      <header class="bar"><span class="total">${Art.stars(3)}<b>${plural(total, "star")}</b></span><button class="quiet" data-parent>For parents</button></header>
      <div class="hello"><h1 tabindex="-1">Hi ${me.name}!</h1><p>Tap an egg to play.</p></div><div class="me">${Art[me.dino]()}</div></div>
      ${shelves.filter((s) => s.length).map((shelf, i) => `<div class="land shelf s${i % 3}">${Art.edge(i)}<ul class="row">${shelf.map((g) => `<li><button class="eggbtn${g.plays[id] ? "" : " fresh"}" data-open="${g.id}">${Art.egg({ ...g, state: eggState(g, id) })}<b>${safe(g.title)}</b>${g.plays[id] ? Art.stars(g.stars[id]) : '<span class="tag">New</span>'}</button></li>`).join("")}</ul>${i === 0 ? Art.frond(Art.C.ink, Art.C.yolk) + Art.frond(Art.C.plum, Art.C.verm) : ""}</div>`).join("")}</section>`;
  };

  async function hopTo(button) {
    const me = app.querySelector(".me");
    const from = me.getBoundingClientRect();
    const to = button.getBoundingClientRect();
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top - from.bottom + to.height * 0.12;
    app.querySelectorAll(".eggbtn").forEach((b) => { b.disabled = true; });
    button.classList.add("chosen");
    if (!calm.matches) {
      await me.animate([
        { transform: "none" }, { transform: `translate(${x * 0.5}px, ${Math.min(0, y) - 90}px) rotate(${x > 0 ? 8 : -8}deg)`, offset: 0.5 },
        { transform: `translate(${x}px, ${y}px)` }], { duration: 620, easing: "cubic-bezier(.4,0,.4,1)", fill: "forwards" }).finished;
    }
    set({ playing: { id: button.dataset.open, as: "child" } });
    go("game");
  }

  /* ---------- The game ---------- */
  function playGame() {
    const { id, as } = state.playing;
    const g = game(id);
    const parent = as === "parent";
    app.innerHTML = Game.html({ title: safe(g.title), exitLabel: parent ? "Stop" : "Back",
      note: parent && !g.nests.length ? "You're trying it out. Your children can't see it yet." : "" });
    app.querySelector("[data-exit]").addEventListener("click", () => go(parent ? "home" : "child"));
    stopGame = Game.start(app.firstElementChild, { onFinish: ({ stars, actions }) => {
      if (!parent) {
        const me = state.child;
        set({ games: state.games.map((x) => (x.id === id ? { ...x, plays: { ...x.plays, [me]: (x.plays[me] || 0) + 1 }, stars: { ...x.stars, [me]: Math.max(stars, x.stars[me] || 0) } } : x)) });
      }
      const share = Object.entries(CHILDREN).map(([cid, c]) => `<button class="light" data-share="${cid}" data-id="${id}">Put in ${c.name}'s nest</button>`).join("");
      actions.innerHTML = parent ? `${share}<button class="light" data-share="both" data-id="${id}">Put in both nests</button><button class="ghost" data-again>Play again</button>`
        : '<button class="main" data-again>Play again</button><button class="light" data-go="child">Back to my eggs</button>';
      if (!["g1"].includes(id)) toast("The mockup has one sample game, so every egg opens this one.");
    } });
  }

  /* ---------- Moving between screens ---------- */
  function show(screen) {
    stopGame();
    stopGame = () => {};
    if (screen === "game") playGame();
    else app.innerHTML = { home, make, child }[screen]();
    app.dataset.screen = screen;
    document.querySelectorAll("#mock a").forEach((a) => a.toggleAttribute("aria-current", a.hash === `#${screen}`));
  }

  function go(screen) {
    if (screen === "make" && state.phase !== "write") set({ phase: "write", draft: BLANK, madeId: null });
    const swap = () => { show(screen); window.scrollTo(0, 0); app.querySelector("h1")?.focus({ preventScroll: true }); };
    if (location.hash !== `#${screen}`) history.pushState(null, "", `#${screen}`);
    if (document.startViewTransition && !calm.matches) document.startViewTransition(swap);
    else swap();
  }
  const refresh = (focus) => { const y = scrollY; show(app.dataset.screen); window.scrollTo(0, y); if (focus) app.querySelector(focus)?.focus({ preventScroll: true }); };

  const ACTIONS = {
    go: (to) => go(to),
    parent: () => { go("home"); toast("The real app asks for the parent's password here."); },
    nest: (id) => { if (app.dataset.screen === "home") { set({ nest: id }); refresh(`[data-nest="${id}"]`); } },
    wait: (id) => { set({ open: state.open === id ? null : id }); refresh(`[data-wait="${id}"]`); },
    share: (to, el) => { share(el.dataset.id, to); go("home"); },
    take: (id) => {
      set({ games: state.games.map((g) => (g.id === id ? { ...g, nests: g.nests.filter((n) => n !== state.nest) } : g)) });
      toast(`${game(id).title} is out of ${CHILDREN[state.nest].name}'s nest.`);
      refresh();
    },
    play: (id) => { set({ playing: { id, as: "parent" } }); go("game"); },
    again: () => go("game"),
    word: (name) => { set({ word: state.word === name ? null : name }); refresh(`[data-word="${name}"]`); },
    set: (value) => {
      const name = state.word;
      const clears = name === "subject" || name === "child" ? { picked: [] } : {};
      set({ draft: { ...state.draft, [name]: value, ...clears }, word: null });
      refresh(`[data-word="${name}"]`);
      app.querySelector("[data-hero]").classList.add("bump");
    },
    list: () => { set({ list: !state.list }); refresh("[data-list]"); },
    suggest: () => typeIdea(suggestion()),
    build: () => build(),
    open: (id, el) => hopTo(el),
  };

  let dragged = false;
  app.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || dragged) { dragged = false; return; }
    const key = Object.keys(ACTIONS).find((k) => k in button.dataset);
    if (key) ACTIONS[key](button.dataset[key], button);
  });
  app.addEventListener("input", (event) => {
    if (event.target.id === "idea") set({ draft: { ...state.draft, idea: event.target.value } });
  });
  app.addEventListener("change", (event) => {
    if (event.target.type !== "checkbox") return;
    const { value, checked } = event.target;
    if (checked && state.draft.picked.length === 3) {
      event.target.checked = false;
      toast("You can pick up to 3 for one game.");
      return;
    }
    const picked = checked ? [...state.draft.picked, value] : state.draft.picked.filter((c) => c !== value);
    set({ draft: { ...state.draft, picked } });
    refresh(`[id="o-${value}"]`);
  });

  /* Drag a waiting egg into a nest */
  app.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-wait]");
    if (!button) return;
    const egg = button.querySelector(".egg");
    const from = { x: event.clientX, y: event.clientY };
    const over = (e) => document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.closest(".nest")).find(Boolean);
    const move = (e) => {
      const x = e.clientX - from.x;
      const y = e.clientY - from.y;
      if (Math.hypot(x, y) > 8) dragged = true;
      egg.style.transform = `translate(${x}px, ${y}px) rotate(${x / 30}deg)`;
      egg.classList.add("lift");
      app.querySelectorAll(".nest").forEach((n) => n.classList.toggle("over", n === over(e)));
    };
    const end = (e) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      egg.style.transform = "";
      egg.classList.remove("lift");
      const nest = e.type === "pointerup" && dragged && over(e);
      if (nest) { share(button.dataset.wait, nest.dataset.nest); refresh(); } else app.querySelectorAll(".nest").forEach((n) => n.classList.remove("over"));
      setTimeout(() => { dragged = false; }, 0);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  });

  /* Three calm colour versions, so the owner can choose */
  function colours(name) {
    document.documentElement.dataset.colours = name;
    document.querySelectorAll("#mock button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.colours === name)));
    try { localStorage.setItem("colours", name); } catch { /* The choice just isn't remembered. */ }
  }
  let chosen = null;
  try { chosen = localStorage.getItem("colours"); } catch { /* Start with the first version. */ }
  colours(["meadow", "lagoon", "apricot"].includes(chosen) ? chosen : "meadow");
  document.getElementById("mock").addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (button) colours(button.dataset.colours);
  });
  const strip = new ResizeObserver(([entry]) => document.documentElement.style.setProperty("--strip", `${entry.target.offsetHeight}px`));
  strip.observe(document.getElementById("mock"));

  /* Paper grain, drawn once on a small tile */
  function grain() {
    const tile = Object.assign(document.createElement("canvas"), { width: 256, height: 256 });
    const pen = tile.getContext("2d");
    for (let i = 0; i < 11000; i += 1) {
      pen.fillStyle = Math.random() > 0.5 ? "rgba(74,26,54,.10)" : "rgba(255,246,227,.13)";
      pen.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
    }
    document.getElementById("grain").style.backgroundImage = `url(${tile.toDataURL()})`;
  }
  grain();

  const fromHash = () => SCREENS.find((s) => `#${s}` === location.hash) || "home";
  document.getElementById("mock").addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link) return;
    event.preventDefault();
    go(link.hash.slice(1));
  });
  addEventListener("popstate", () => show(fromHash()));
  /* Keep the parent's words if a new version of the page loads while it's open */
  const hot = window.claude?.hot;
  const begin = (saved) => {
    if (saved?.state) set(saved.state);
    show(fromHash());
  };
  hot?.snapshot(() => ({ state }));
  if (hot?.ready) hot.ready(begin);
  else begin(hot?.data);
}
