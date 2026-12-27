import { useState, type SubmitEvent } from "react";
import { useSave } from "./useSave";

type Problems<T> = { [field in keyof T]?: string | undefined };

type FormOptions<T> = {
  start: T;
  /** What still has to be put right, in the order the fields appear. */
  check: (answers: T) => Problems<T>;
  send: (answers: T) => Promise<void>;
  /** Someone changed an answer. */
  onChange?: (answers: T) => void;
};

/**
 * One form: what's typed, what's wrong with it, and sending it once. Messages appear only after
 * the first try to send, and nothing that was typed is ever lost.
 */
export function useForm<T extends object>({ start, check, send, onChange }: FormOptions<T>) {
  const { saving, problem, save } = useSave();
  const [answers, setAnswers] = useState(start);
  const [sent, setSent] = useState(start);
  const [checked, setChecked] = useState(false);
  const problems = check(answers);

  /** The server refused this answer, and it hasn't been changed since. */
  const isRefused = (field: keyof T) =>
    problem?.fields.includes(String(field)) && sent[field] === answers[field];

  function problemWith(field: keyof T): string | undefined {
    if (checked && problems[field]) return problems[field];
    return isRefused(field) ? "We can't use this one. Change it and try again." : undefined;
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    const first = Object.entries(problems).find(([, wrong]) => wrong)?.[0];
    if (first) {
      event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setSent(answers);
    void save(() => send(answers));
  }

  return {
    answers,
    change: (part: Partial<T>) => {
      // What's being sent stays as it is until we know whether it was saved.
      if (saving) return;
      const changed = { ...answers, ...part };
      setAnswers(changed);
      onChange?.(changed);
    },
    problems,
    problemWith,
    /** What went wrong with the whole form, in words for the parent. */
    failure: problem?.message,
    saving,
    submit,
  };
}
