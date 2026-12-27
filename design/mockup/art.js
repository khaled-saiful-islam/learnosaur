/* Every drawing in the mockup, in a cut-paper folk-art style: flat shapes, few inks, rich ornament.
   Each function returns an SVG string. Everything is drawn here; nothing is downloaded. */
const Art = (() => {
  /* Colours live in style.css, so each one only changes in one place. */
  const NAMES = ["ink", "mint", "pink", "rose", "wine", "plum", "verm", "yolk", "shell", "lilac", "hill", "far", "sun", "ray", "mark", "grass", "ink-deep", "verm-deep", "plum-deep"];
  const C = Object.fromEntries(NAMES.map((name) => [name, `var(--${name})`]));
  const EGG = "M50 4C74 4 94 40 94 72C94 100 75 118 50 118C25 118 6 100 6 72C6 40 26 4 50 4Z";
  const CRACK = "M0 66L14 58L25 70L38 57L50 71L62 58L75 70L87 57L100 66";

  let nextId = 0;
  const uid = () => `a${(nextId += 1)}`;
  const many = (items, draw) => items.map(draw).join("");
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  /* ---------- Ornaments ---------- */
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const leaf = (x, y, turn, size, c) => `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${size})" d="M0 0C6 -9 6 -20 0 -30C-6 -20 -6 -9 0 0Z" fill="${c}"/>`;
  const rosette = (x, y, r, n, petal, heart, seed) =>
    `${many(range(n), (i) => leaf(x, y, (360 / n) * i, r / 30, petal))}${dot(x, y, r * 0.3, heart)}${dot(x, y, r * 0.13, seed)}`;
  const row = (y, step, draw) => many(range(Math.ceil(104 / step)), (i) => draw(i * step + step / 2 - 2, y));
  const line = (y, c, w = 1.6) => `<path d="M0 ${y}H100" stroke="${c}" stroke-width="${w}"/>`;
  const dots = (y, c, r = 2.2, step = 9) => row(y, step, (x) => dot(x, y, r, c));
  const scallops = (y, c, step = 13) => row(y, step, (x) => `<path d="M${x - step / 2} ${y}a${step / 2} ${step / 2} 0 0 0 ${step} 0Z" fill="${c}"/>`);
  const peaks = (y, c, step = 12) => row(y, step, (x) => `<path d="M${x - step / 2} ${y}L${x} ${y - 10}L${x + step / 2} ${y}Z" fill="${c}"/>`);
  const gems = (y, c, step = 13) => row(y, step, (x) => `<path d="M${x} ${y - 6}L${x + 5} ${y}L${x} ${y + 6}L${x - 5} ${y}Z" fill="${c}"/>`);
  const buds = (y, c, step = 11) => row(y, step, (x) => leaf(x, y + 5, 0, 0.36, c));

  /* Each subject has its own colour and its own painted motif, so colour is never the only clue. */
  const SUBJECTS = {
    Maths: { base: C.yolk, a: C.verm, b: C.ink, c: C.shell, band: dots, edge: peaks,
      motif: () => `${rosette(50, 69, 24, 8, C.verm, C.ink, C.yolk)}${many(range(8), (i) => dot(50 + 21 * Math.cos((i + 0.5) * 0.785), 69 + 21 * Math.sin((i + 0.5) * 0.785), 2.4, C.shell))}` },
    English: { base: C.verm, a: C.shell, b: C.plum, c: C.pink, band: dots, edge: scallops,
      motif: () => `<path d="M50 94C50 78 50 74 50 66" stroke="${C.plum}" stroke-width="3"/>${leaf(50, 90, -62, 0.72, C.plum)}${leaf(50, 90, 62, 0.72, C.plum)}
        <path d="M50 74C34 74 30 60 32 46L42 55L50 43L58 55L68 46C70 60 66 74 50 74Z" fill="${C.shell}"/>${leaf(50, 71, 0, 0.6, C.pink)}` },
    Science: { base: C.mint, a: C.ink, b: C.verm, c: C.shell, band: buds, edge: dots,
      motif: () => `<path d="M50 96V46" stroke="${C.ink}" stroke-width="2.6"/>${many([[92, 0.8], [79, 0.72], [66, 0.58]], ([y, s]) => leaf(50, y, -58, s, C.ink) + leaf(50, y, 58, s, C.ink))}
        ${leaf(50, 52, 0, 0.5, C.ink)}${many([[29, 70], [71, 70], [35, 53], [65, 53]], ([x, y]) => dot(x, y, 3, C.verm))}` },
    Computing: { base: C.lilac, a: C.plum, b: C.verm, c: C.shell, band: gems, edge: gems,
      motif: () => many([[25, C.plum], [18, C.shell], [12, C.verm], [5, C.plum]], ([r, c]) => `<path d="M50 ${69 - r}L${50 + r} 69L50 ${69 + r}L${50 - r} 69Z" fill="${c}"/>`)
        + many([[27, 51], [73, 51], [27, 87], [73, 87]], ([x, y]) => `<path d="M${x} ${y - 6}l6 6l-6 6l-6 -6Z" fill="${C.plum}"/>`) },
    Humanities: { base: C.pink, a: C.plum, b: C.yolk, c: C.shell, band: peaks, edge: scallops,
      motif: () => `${many(range(9), (i) => leaf(50, 76, -88 + i * 22, 1, C.yolk))}${dot(50, 76, 13, C.verm)}<path d="M4 94L24 66L38 82L50 68L64 84L78 64L98 94Z" fill="${C.plum}"/>` },
  };
  const amount = (level) => ({ Easy: 0, Medium: 1, Advanced: 2 })[level] ?? 1;

  /* An unpainted egg, waiting to become a game. */
  const unpainted = () => `<rect width="100" height="122" fill="${C.shell}"/><g fill="none" stroke="${C.rose}" stroke-width="1.1">
    <path d="M0 28H100M0 32H100M0 92H100M0 96H100"/>
    ${row(28, 11, (x) => `<path d="M${x} 27C${x + 3} 22 ${x + 3} 17 ${x} 12C${x - 3} 17 ${x - 3} 22 ${x} 27Z"/>`)}
    ${row(104, 11, (x) => `<circle cx="${x}" cy="104" r="3.4"/>`)}</g>`;

  function shell({ subject, level, plain }) {
    const s = SUBJECTS[subject];
    if (!s) return unpainted();
    const n = amount(level);
    const ends = n > 1 ? `<path d="M0 0H100V22H0Z" fill="${s.b}"/>${dots(15, s.base, 2, 8)}<path d="M0 110H100V122H0Z" fill="${s.b}"/>` : "";
    const second = n > 0 ? `${line(36.5, s.b)}${s.edge(108, s.b)}${line(98, s.b)}` : "";
    return `<rect width="100" height="122" fill="${s.base}"/>${ends}${s.band(30, s.a)}${line(23, s.b)}${second}${plain ? dots(103, s.a) : s.motif()}
      <path d="M72 -4C104 44 96 104 40 126L112 126V-4Z" fill="${C.plum}" opacity=".13"/>`;
  }

  const eye = (x, y, r = 7, ring = C.shell) => `<g class="eye">${dot(x, y, r, ring)}${dot(x + r * 0.15, y, r * 0.55, C.plum)}${dot(x + r * 0.35, y - r * 0.25, r * 0.17, C.shell)}</g>`;

  const hatchling = () => `<path d="M34 90C30 66 32 50 40 42C36 22 52 12 66 18C84 20 92 32 88 42C84 50 72 52 66 52C66 66 68 78 66 90Z" fill="${C.pink}"/>
    ${leaf(42, 30, -62, 0.5, C.verm)}${leaf(38, 40, -78, 0.5, C.verm)}${leaf(52, 20, -28, 0.45, C.verm)}${dot(48, 60, 2.6, C.wine)}${dot(56, 66, 2.6, C.wine)}${dot(46, 70, 2.6, C.wine)}
    ${eye(63, 31, 6.4)}${dot(82, 31, 1.8, C.plum)}<path d="M68 43C75 44 81 42 85 39" stroke="${C.plum}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;

  /* state: "whole" (new), "cracked" (played) or "hatched" (three stars) */
  function egg({ subject, level, state = "whole", label = "" } = {}) {
    const clip = uid();
    const low = uid();
    const body = shell({ subject, level, plain: label !== "" });
    const defs = `<defs><clipPath id="${clip}"><path d="${EGG}"/></clipPath><clipPath id="${low}"><path d="${CRACK}V130H0Z"/></clipPath></defs>`;
    if (state === "hatched") {
      return `<svg class="egg" viewBox="0 -8 100 130" aria-hidden="true">${defs}<g transform="translate(2 4)">${hatchling()}</g>
        <g clip-path="url(#${low})"><g clip-path="url(#${clip})">${body}</g></g></svg>`;
    }
    const crack = state === "cracked"
      ? `<path d="M100 42L80 50L70 40L57 54L47 44L36 56" fill="none" stroke="${C.plum}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` : "";
    const text = label === "" ? "" : `<rect x="6" y="46" width="88" height="46" rx="6" fill="${C.shell}"/>
      <path d="M8 51H92M8 87H92" stroke="${C.verm}" stroke-width="1.6"/><text x="50" y="80.5" text-anchor="middle" class="eggtext">${label}</text>`;
    return `<svg class="egg" viewBox="0 -8 100 130" aria-hidden="true">${defs}<g clip-path="url(#${clip})">${body}${text}${crack}</g></svg>`;
  }

  /* ---------- Nests ---------- */
  const bowlBack = () => `<svg class="bowl back" viewBox="0 0 240 92" aria-hidden="true"><ellipse cx="120" cy="28" rx="110" ry="21" fill="${C.plum}"/></svg>`;
  function bowlFront() {
    const clip = uid();
    const shape = "M8 26C12 70 58 90 120 90C182 90 228 70 232 26C196 48 44 48 8 26Z";
    const weave = (dy, c, step, off) => many(range(22), (i) => {
      const x = 4 + off + i * step;
      const y = dy - 15 * ((x - 120) / 120) ** 2;
      return `<path d="M${x} ${y}q${step / 2} -9 ${step} 0q${-step / 2} 9 ${-step} 0Z" fill="${c}"/>`;
    });
    return `<svg class="bowl front" viewBox="0 0 240 92" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${shape}"/></clipPath></defs>
      ${many([[14, 30, -58], [30, 37, -34], [226, 30, 58], [210, 37, 34], [8, 27, -82], [232, 27, 82]], ([x, y, a]) => leaf(x, y, a, 0.62, C.yolk))}
      <path d="${shape}" fill="${C.wine}"/><g clip-path="url(#${clip})">${weave(54, C.yolk, 16, 0)}${weave(66, C.verm, 16, 8)}${weave(78, C.pink, 16, 0)}${weave(90, C.yolk, 16, 8)}</g></svg>`;
  }

  /* ---------- Dinosaurs ---------- */
  const trike = () => `<svg class="dino" viewBox="0 0 260 190" aria-hidden="true">
    <g fill="${C["ink-deep"]}"><path d="M80 126h28v52q0 8-14 8t-14-8ZM152 126h28v52q0 8-14 8t-14-8Z"/></g>
    <path d="M4 58C14 84 34 88 56 78C80 54 112 48 138 54C182 60 198 96 190 138C184 148 170 152 158 153V178Q158 187 142 187T126 178V155C112 157 98 157 86 155V178Q86 187 70 187T54 178V148C20 134 2 104 4 58Z" fill="${C.ink}"/>
    ${many([[74, 70, -30], [92, 62, -16], [111, 57, -6], [130, 58, 6]], ([x, y, a]) => leaf(x, y, a, 0.5, C.verm))}
    ${rosette(98, 106, 27, 10, C.mint, C.verm, C.yolk)}
    ${many(range(10), (i) => dot(98 + 34 * Math.cos(i * 0.628 + 0.3), 106 + 34 * Math.sin(i * 0.628 + 0.3), 2.6, C.yolk))}
    ${many([[22, 82, 3], [32, 92, 3.4], [44, 100, 3.8], [30, 106, 3]], ([x, y, r]) => dot(x, y, r, C.mint))}
    <path d="M56 168h28M128 168h28" stroke="${C.mint}" stroke-width="3"/>${many([62, 70, 78, 134, 142, 150], (x) => dot(x, 178, 2.6, C.yolk))}
    ${many(range(14), (i) => leaf(186, 80, i * 25.7, 2.55, i % 2 ? C.verm : C.shell))}
    ${many(range(14), (i) => leaf(186, 80, i * 25.7 + 12.85, 2.1, C.yolk))}${many(range(14), (i) => leaf(186, 80, i * 25.7, 1.65, C.verm))}${dot(186, 80, 36, C.wine)}
    ${many(range(14), (i) => dot(186 + 55 * Math.cos(i * 0.4488 + 0.224 - 1.571), 80 + 55 * Math.sin(i * 0.4488 + 0.224 - 1.571), 2.4, C.wine))}
    <path d="M204 66Q222 42 234 8Q236 44 224 74ZM180 58Q196 34 200 0Q208 34 200 62Z" fill="${C.shell}"/>
    <path d="M166 70C188 48 226 60 256 104C246 122 204 130 176 118C160 108 156 86 166 70Z" fill="${C.ink}"/>
    <path d="M232 82Q246 72 252 52Q256 78 246 96Z" fill="${C.shell}"/>
    <path d="M240 94C250 98 256 102 256 105C250 114 242 118 231 121C240 112 242 102 240 94Z" fill="${C.yolk}"/>
    ${eye(206, 84, 7.5)}${many([[178, 84], [184, 96], [176, 100]], ([x, y]) => dot(x, y, 2.6, C.mint))}
    <path d="M200 108C212 112 222 111 231 107" stroke="${C.pink}" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;

  const rex = () => `<svg class="dino" viewBox="0 0 240 230" aria-hidden="true">
    <path d="M112 176h26l6 38q16 0 20 12h-40l-16-34z" fill="${C["verm-deep"]}"/>
    <path d="M150 86L214 80C212 98 186 108 154 104Z" fill="${C.plum}"/>
    <path d="M4 112C10 138 34 154 66 142C70 112 84 92 98 82C84 64 86 44 98 32C120 8 200 8 226 34C236 52 232 72 218 78L160 86C172 118 168 164 138 194C134 200 126 204 118 207V214Q136 214 138 226H86V204C48 200 4 168 4 112Z" fill="${C.verm}"/>
    <path d="M154 96C166 128 158 168 134 190C120 160 126 120 154 96Z" fill="${C.shell}"/>
    ${many([[112, 15], [126, 19], [140, 19], [154, 17], [168, 13]], ([y, w], i) => `<path d="M${149 - i * 2.4 - w} ${y}q${w} 9 ${w * 2} 0" stroke="${C.rose}" stroke-width="3" fill="none"/>`)}
    ${many([[106, 34, -52], [97, 50, -72], [92, 68, -92], [82, 96, -62], [70, 118, -52], [122, 20, -30], [142, 14, -12], [54, 144, -24], [34, 140, 0], [18, 128, 14]], ([x, y, a]) => leaf(x, y, a, 0.72, C.plum))}
    ${rosette(98, 158, 24, 8, C.yolk, C.plum, C.shell)}${many(range(8), (i) => dot(98 + 29 * Math.cos(i * 0.785 + 0.39), 158 + 29 * Math.sin(i * 0.785 + 0.39), 2.6, C.shell))}
    ${many([[116, 52], [126, 64], [134, 46], [122, 38]], ([x, y]) => dot(x, y, 3, C.yolk))}
    <path d="M152 122C166 124 173 132 175 140M175 140l8-2M175 140l4 8" stroke="${C.plum}" stroke-width="6.5" fill="none" stroke-linecap="round"/>
    <path d="M168 85l6 10 7-11 6 9 7-11 6 8 7-10" fill="${C.shell}"/>
    ${eye(160, 44, 9.5)}${dot(217, 42, 3.2, C.plum)}</svg>`;

  /* The long-neck's body. The game draws its neck and head live. The shoulder is at (150, 52). */
  const longBody = () => `
    <g fill="${C["plum-deep"]}"><path d="M36 130h34v62q0 10-17 10t-17-10ZM126 126h34v66q0 10-17 10t-17-10Z"/></g>
    <path d="M-170 34C-146 82 -96 98 -34 84C-6 40 34 18 84 16C146 14 186 44 184 98C182 132 158 152 126 158V192Q126 202 107 202T88 192V163C70 165 50 165 32 163V192Q32 202 13 202T-6 192V157C-80 160 -160 112 -170 34Z" fill="${C.plum}"/>
    ${many([[-18, 66, -44], [2, 44, -34], [26, 28, -22], [52, 19, -12], [80, 16, 0], [108, 18, 10]], ([x, y, a]) => leaf(x, y, a, 0.7, C.verm))}
    ${rosette(68, 92, 46, 12, C.yolk, C.verm, C.shell)}${many(range(12), (i) => leaf(68, 92, i * 30 + 15, 1, C.pink))}${rosette(68, 92, 24, 12, C.wine, C.verm, C.shell)}
    ${many(range(24), (i) => dot(68 + 56 * Math.cos(i * 0.2618), 92 + 56 * Math.sin(i * 0.2618), i % 2 ? 2.4 : 3.6, C.mint))}
    ${many([[-46, 106, 5], [-66, 105, 4.6], [-86, 101, 4.2], [-104, 95, 3.8], [-121, 86, 3.4], [-136, 75, 3], [-30, 126, 4.4], [-54, 124, 4], [-76, 119, 3.6]], ([x, y, r]) => dot(x, y, r, C.pink))}
    <path d="M-6 180h38M88 180h38" stroke="${C.yolk}" stroke-width="3.4"/>${many([2, 13, 24, 96, 107, 118], (x) => dot(x, 191, 3, C.pink))}`;

  const longHead = () => `
    ${leaf(-8, -28, -16, 0.72, C.verm)}${leaf(6, -30, 6, 0.72, C.yolk)}
    <path d="M-24 -23C-6 -38 30 -32 58 -12C70 -2 66 14 50 17L-8 23C-30 19 -36 -9 -24 -23Z" fill="${C.plum}"/>
    <path d="M8 13C26 18 42 16 56 8" stroke="${C.pink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    ${eye(14, -12, 8)}${dot(54, -5, 2.4, C.pink)}${many([[-12, -8], [-14, 4], [-4, 8]], ([x, y]) => dot(x, y, 2.4, C.mint))}`;

  /* ---------- Plants, sky and land ---------- */
  function frond(color, bead) {
    const at = (t) => ({ x: 100 * (1 - t) ** 2 + 2 * 84 * t * (1 - t) + 150 * t * t, y: 260 * (1 - t) ** 2 + 2 * 110 * t * (1 - t) + 24 * t * t });
    const leaves = many(range(9), (i) => {
      const t = 0.12 + i * 0.1;
      const p = at(t);
      const q = at(t + 0.02);
      const turn = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + 90;
      const s = 2.3 - i * 0.18;
      return leaf(p.x, p.y, turn - 62, s, color) + leaf(p.x, p.y, turn + 62, s, color);
    });
    return `<svg class="frond" viewBox="0 0 230 260" aria-hidden="true"><path d="M100 260Q84 110 150 24" fill="none" stroke="${color}" stroke-width="4"/>${leaves}${leaf(149, 26, 26, 0.9, color)}
      ${many(range(8), (i) => { const p = at(0.17 + i * 0.1); return dot(p.x, p.y, 3, bead); })}</svg>`;
  }

  const sun = (x, y, r) => `${many(range(28), (i) => leaf(x, y, i * 12.857, (r * 1.42) / 30, i % 2 ? C.ray : C.shell))}${dot(x, y, r, C.sun)}
    <circle cx="${x}" cy="${y}" r="${r * 0.86}" fill="none" stroke="${C.shell}" stroke-width="3" stroke-dasharray="1 12" stroke-linecap="round"/>`;

  function volcano(x, top) {
    const clip = uid();
    const h = 640 - top;
    const cone = `M${x - h * 0.62} 640L${x - 46} ${top}C${x - 20} ${top - 10} ${x + 20} ${top - 10} ${x + 46} ${top}L${x + h * 0.62} 640Z`;
    const zig = (y, c, s) => `<path d="M${x - 260} ${y}${many(range(26), (i) => `l${s} ${i % 2 ? s : -s}`)}" fill="none" stroke="${c}" stroke-width="5"/>`;
    return `<defs><clipPath id="${clip}"><path d="${cone}"/></clipPath></defs><path d="${cone}" fill="${C.wine}"/>
      <g clip-path="url(#${clip})">${zig(top + 120, C.pink, 20)}${many(range(27), (i) => dot(x - 260 + i * 20, top + 152, 4, C.yolk))}${zig(top + 196, C.rose, 20)}
      ${many([-52, -26, 0, 26, 52], (dx, i) => `<path transform="translate(${x + dx} ${top - 14}) scale(1.5 ${[2, 2.9, 2.2, 3.2, 2]
        [i]})" d="M-10 0H10V18C10 32 -10 32 -10 18Z" fill="${i % 2 ? C.yolk : C.verm}"/>`)}
      <path d="M${x + 20} ${top - 20}L${x + 70} 660H${x + 460}V${top - 20}Z" fill="${C.plum}" opacity=".3"/></g>`;
  }

  /* scene: "nests" puts the sun behind the new egg, "valley" has the volcano, "game" has no sun so the egg stands out. */
  function far(scene = "valley") {
    const mark = uid();
    const grass = uid();
    const nests = scene === "nests";
    return `<svg class="far" viewBox="0 0 1440 700" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>
      <pattern id="${mark}" width="58" height="46" patternUnits="userSpaceOnUse">${leaf(14, 24, 0, 0.5, C.mark)}${leaf(43, 46, 0, 0.5, C.mark)}</pattern>
      <pattern id="${grass}" width="44" height="34" patternUnits="userSpaceOnUse"><path d="M8 16q3 -8 0 -14M8 16q8 -4 10 -11M8 16q-7 -4 -9 -10M31 33q3 -8 0 -14M31 33q8 -4 10 -11M31 33q-7 -4 -9 -10" fill="none" stroke="${C.grass}" stroke-width="2.4" stroke-linecap="round"/></pattern></defs>
      ${{ nests: sun(720, 330, 190), valley: sun(905, 262, 118) + volcano(905, 300), game: volcano(880, 370) }[scene]}
      ${many(nests ? ["M0 470C180 380 330 420 520 500C700 560 800 530 930 480C1110 400 1290 410 1440 460V700H0Z"] : ["M0 520C180 430 330 480 520 540C700 590 800 570 930 540C1110 460 1290 470 1440 510V700H0Z"], (d) => `<path d="${d}" fill="${C.far}"/><path d="${d}" fill="url(#${mark})"/>`)}
      ${many(nests ? ["M0 580C200 500 420 520 640 560C860 600 1120 510 1440 556V700H0Z"] : ["M0 610C200 540 420 560 640 600C860 640 1120 540 1440 590V700H0Z"], (d) => `<path d="${d}" fill="${C.plum}" opacity=".18" transform="translate(0 -9)"/><path d="${d}" fill="${C.hill}"/><path d="${d}" fill="url(#${grass})"/>`)}</svg>`;
  }

  const EDGES = [
    "M0 92V46C240 -6 470 4 720 40C960 74 1200 60 1440 14V92Z",
    "M0 92V22C260 70 520 66 760 34C1000 2 1240 16 1440 52V92Z",
    "M0 92V60C300 0 620 14 860 44C1080 70 1280 50 1440 26V92Z",
  ];
  const edge = (i = 0) => `<svg class="edge" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path class="cast" d="${EDGES[i % EDGES.length]}"/><path d="${EDGES[i % EDGES.length]}"/></svg>`;

  const star = (on) => `<svg class="star${on ? " on" : ""}" viewBox="0 0 40 40" aria-hidden="true">${many(range(5), (i) => `<path transform="rotate(${i * 72} 20 21)" d="M20 23C12 16 14 8 20 1C26 8 28 16 20 23Z"/>`)}</svg>`;
  const stars = (n) => `<span class="stars" role="img" aria-label="${n} of 3 stars">${many([1, 2, 3], (i) => star(i <= n))}</span>`;
  const chevron = () => '<svg class="chev" viewBox="0 0 20 12" aria-hidden="true"><path d="M2 2Q10 14 18 2" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';

  /* The name, with a painted egg for its "o". The dark outline keeps it readable as a letter. */
  function logo() {
    const clip = uid();
    return `<span class="logo" role="img" aria-label="Learnosaur">Learn<svg viewBox="-2 -4 104 130" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${EGG}"/></clipPath></defs>
      <g clip-path="url(#${clip})"><path d="${EGG}" fill="${C.yolk}"/><path d="M-2 76l13 -18l13 18l13 -18l13 18l13 -18l13 18l13 -18l13 18" fill="none" stroke="${C.verm}" stroke-width="11" stroke-linejoin="round"/></g>
      <path d="${EGG}" fill="none" stroke="currentColor" stroke-width="15"/></svg>saur</span>`;
  }

  return { C, SUBJECTS, logo, egg, bowlBack, bowlFront, trike, rex, longBody, longHead, stars, frond, far, edge, chevron };
})();
