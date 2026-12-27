/** Catches typing mistakes straight away. The server has the last word on what an email can be. */
const EMAIL = /^\S+@\S+\.\S+$/;

export const isEmail = (text: string) => EMAIL.test(text.trim());

export const ASK_FOR_EMAIL = "Type your email, like name@mail.com.";

/** For a password they already have. Only the server can say more. */
export const passwordProblem = (password: string) => (password ? undefined : "Type your password.");

export function newPasswordProblem(password: string): string | undefined {
  const { length } = Array.from(password);
  if (length < 8) return "Use at least 8 characters.";
  if (length > 128) return "Use 128 characters or fewer.";
  return undefined;
}
