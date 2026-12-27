/**
 * Whether someone typed, pasted or deleted this themselves. Keys and pasting say what they did.
 * Browsers that fill in a saved password say something else, or nothing, and each does it
 * differently. So this lists what counts, not what doesn't.
 */
export const isByHand = (event: Event) =>
  event instanceof InputEvent &&
  /^(insertText|insertCompositionText|insertFromComposition|insertFromPaste|delete)/.test(
    event.inputType,
  );
