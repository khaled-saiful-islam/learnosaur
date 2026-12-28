import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Field } from "./Field";

test("a phone doesn't correct a password while it's shown", async () => {
  render(<Field label="Your password" type="password" />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Show password" }));
  const box = screen.getByLabelText("Your password");
  expect(box).toHaveAttribute("type", "text");
  expect(box).toHaveAttribute("autocorrect", "off");
  expect(box).toHaveAttribute("autocapitalize", "none");
});
