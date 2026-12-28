import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../src/index.css";
import { ignoreSecondTaps } from "../src/ui/secondTap";
import { TryPage } from "./TryPage";

const root = document.getElementById("root");
if (!root) throw new Error("try/index.html has no element with the id 'root'");
ignoreSecondTaps(document);
createRoot(root).render(
  <StrictMode>
    <TryPage />
  </StrictMode>,
);
