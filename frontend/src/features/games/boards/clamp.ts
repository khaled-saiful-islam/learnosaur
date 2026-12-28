export const clamp = (low: number, value: number, high: number) =>
  Math.min(high, Math.max(low, value));
