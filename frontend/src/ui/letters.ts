/** How long a text is, as the server counts it: an emoji is one letter. */
export const lengthOf = (text: string) => Array.from(text.trim()).length;

export const letters = (count: number) => `${String(count)} letter${count === 1 ? "" : "s"}`;
