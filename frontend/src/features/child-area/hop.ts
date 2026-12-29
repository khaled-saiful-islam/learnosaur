/** How much wider than the egg it is when it lands. It jumps away from us, so it gets smaller. */
const ON_THE_EGG = 1.5;

/** The child's own dinosaur jumps onto the egg they tapped. */
export async function hop(dinosaur: HTMLElement, egg: HTMLElement) {
  const from = dinosaur.getBoundingClientRect();
  const to = egg.getBoundingClientRect();
  const size = Math.min(1, (to.width * ON_THE_EGG) / from.width);
  // It grows and shrinks around the middle of its feet.
  const x = to.left + to.width / 2 - (from.left + from.width / 2);
  const y = to.top - from.bottom + to.height * 0.12;
  const top = Math.min(0, y) - 90;
  const half = (1 + size) / 2;
  const steps = [
    { transform: "none" },
    {
      transform: `translate(${String(x / 2)}px, ${String(top)}px) scale(${String(half)}) rotate(${x > 0 ? "8" : "-8"}deg)`,
      offset: 0.5,
    },
    { transform: `translate(${String(x)}px, ${String(y)}px) scale(${String(size)})` },
  ];
  const timing = { duration: 620, easing: "cubic-bezier(.4,0,.4,1)", fill: "forwards" } as const;
  await dinosaur.animate(steps, timing).finished;
}
