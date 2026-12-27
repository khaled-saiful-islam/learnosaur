/** Someone who asked their device for less movement. */
export const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
