export const PIN_LENGTH = 4;

export const pinProblem = (pin: string) =>
  /^[0-9]*$/.test(pin) && pin.length === PIN_LENGTH ? undefined : "Use 4 digits, from 0 to 9.";

/** The parent can see the PIN while choosing it, because they have to tell their child. */
export const PIN_FIELD = {
  name: "pin",
  inputMode: "numeric",
  autoComplete: "off",
  maxLength: PIN_LENGTH,
} as const;
