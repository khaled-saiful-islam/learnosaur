import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Link, Redirect, usePath } from "./route";

const Path = () => <p>{usePath()}</p>;

test("a link changes the page without loading it again, and Back returns", async () => {
  render(
    <>
      <Path />
      <Link to="/next">Next</Link>
    </>,
  );
  await userEvent.setup().click(screen.getByRole("link", { name: "Next" }));
  expect(screen.getByText("/next")).toBeInTheDocument();
  act(() => {
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(screen.getByText("/")).toBeInTheDocument();
});

test("a link opened in a new tab is left to the browser", async () => {
  render(
    <>
      <Path />
      <Link to="/next">Next</Link>
    </>,
  );
  const user = userEvent.setup();
  await user.keyboard("{Meta>}");
  await user.click(screen.getByRole("link", { name: "Next" }));
  expect(screen.getByText("/")).toBeInTheDocument();
});

test("a redirect takes the place of the page it left, so Back doesn't get stuck", () => {
  const before = window.history.length;
  render(
    <>
      <Path />
      <Redirect to="/start" />
    </>,
  );
  expect(screen.getByText("/start")).toBeInTheDocument();
  expect(window.history.length).toBe(before);
});
