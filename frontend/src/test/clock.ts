import { act } from "@testing-library/react";
import { vi } from "vitest";

/** Let time go by on the test's own clock (setup.ts), and let the page do what it planned for then. */
export const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
