import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { keepNotesFresh } from "./api/notes";
import { App } from "./App";
import "./index.css";
import { prepareForOffline } from "./offline/prepareForOffline";
import { ignoreSecondTaps } from "./ui/secondTap";
import { startAgainAfterBack } from "./ui/startAgain";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no element with the id 'root'");
// Tells index.html that the app has arrived, so its own message is never needed again.
document.documentElement.dataset.app = "open";
keepNotesFresh();
ignoreSecondTaps(document);
startAgainAfterBack(root);
void prepareForOffline();
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
