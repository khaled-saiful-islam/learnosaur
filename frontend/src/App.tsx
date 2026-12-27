import { useEffect, useState } from "react";

const MESSAGES = {
  checking: "checking…",
  ok: "ok",
  down: "not working. Try again soon.",
};

async function checkServer(): Promise<"ok" | "down"> {
  try {
    const response = await fetch("/api/health", { signal: AbortSignal.timeout(10_000) });
    return response.ok ? "ok" : "down";
  } catch {
    return "down";
  }
}

export function App() {
  const [server, setServer] = useState<keyof typeof MESSAGES>("checking");
  useEffect(() => {
    void checkServer().then(setServer);
  }, []);
  return <p>Server: {MESSAGES[server]}</p>;
}
