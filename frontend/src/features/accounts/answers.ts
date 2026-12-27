/** Catches typing mistakes straight away. The server has the last word on what an email can be. */
const EMAIL = /^\S+@\S+\.\S+$/;

export const isEmail = (text: string) => EMAIL.test(text.trim());

export const ASK_FOR_EMAIL = "Type your email, like name@mail.com.";

export function newPasswordProblem(password: string): string | undefined {
  const { length } = Array.from(password);
  if (length < 8) return "Use at least 8 characters.";
  if (length > 128) return "Use 128 characters or fewer.";
  return undefined;
}

/** Put the cursor in the first field that needs attention. */
export function focusFirst(form: HTMLFormElement, problems: Record<string, string | undefined>) {
  const first = Object.entries(problems).find(([, problem]) => problem)?.[0];
  const field = first && form.elements.namedItem(first);
  if (field instanceof HTMLElement) field.focus();
  return Boolean(first);
}
