import { useState } from "react";
import { Field } from "../../ui/Field";
import { isByHand } from "./isByHand";

type PasswordFieldProps = {
  label?: string;
  hint?: string;
  autoComplete?: "off" | "new-password";
  /** What to say when the browser fills it in. */
  refusal?: string;
  value: string;
  problem: string | undefined;
  onChange: (password: string) => void;
};

/**
 * The parent's password. It has to be typed or pasted, on every device: a browser fills in a saved
 * one for anyone, and a child may be holding this (D-20).
 */
export function PasswordField({
  label = "Your password",
  hint,
  // Many browsers fill it in even when it's "off", so this alone isn't enough.
  autoComplete = "off",
  refusal = "Type your password yourself. A saved one would work for a child too.",
  value,
  problem,
  onChange,
}: PasswordFieldProps) {
  const [refused, setRefused] = useState(false);
  return (
    <Field
      label={label}
      name="password"
      type="password"
      autoComplete={autoComplete}
      {...(hint && { hint })}
      value={value}
      problem={refused ? refusal : problem}
      onChange={({ target, nativeEvent }) => {
        const isFilledIn = target.value !== "" && !isByHand(nativeEvent);
        setRefused(isFilledIn);
        onChange(isFilledIn ? "" : target.value);
      }}
    />
  );
}
