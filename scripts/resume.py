#!/usr/bin/env python3
"""Show where the project stands, so any new session can continue.

Usage: python3 scripts/resume.py
Everything comes from the project's files and git, never from an earlier session.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path
from typing import NamedTuple

ROOT = Path(__file__).resolve().parent.parent
TASK = re.compile(r"^### (Task \d+: .+)$")
APPROVED = re.compile(r"^\*\*Approved:\*\* yes\b", re.MULTILINE)
STEP = re.compile(r"^- \[([ xX])\] (.+)$")
MAX_FILES_SHOWN = 10


class Step(NamedTuple):
    task: str
    text: str
    done: bool


def read(relative: str) -> str:
    path = ROOT / relative
    return path.read_text(encoding="utf-8") if path.exists() else ""


def section(text: str, heading: str) -> str:
    pattern = rf"^## {re.escape(heading)}\n(.*?)(?=^## |\Z)"
    match = re.search(pattern, text, re.MULTILINE | re.DOTALL)
    return match.group(1).strip() if match else f"MISSING: add '## {heading}' to docs/progress.md"


def steps_in(plan: Path) -> list[Step]:
    task, steps = "", []
    for line in plan.read_text(encoding="utf-8").splitlines():
        if heading := TASK.match(line):
            task = heading.group(1)
        elif step := STEP.match(line):
            steps = [*steps, Step(task, step.group(2).replace("**", ""), step.group(1) != " ")]
    return steps


def plan_status() -> str:
    for plan in sorted((ROOT / "docs/plans").glob("*.md")):
        steps = steps_in(plan)
        remaining = [step for step in steps if not step.done]
        if remaining:
            name = plan.relative_to(ROOT)
            if not APPROVED.search(plan.read_text(encoding="utf-8")):
                return f"{name}: NOT APPROVED by the owner. Don't start it. Ask first."
            done = len(steps) - len(remaining)
            return (
                f"{name}: {done} of {len(steps)} steps done\n"
                f"Next step: {remaining[0].task}\n  {remaining[0].text}"
            )
    return "No open steps. Write the detailed plan for the next phase in docs/build-plan.md."


def feature_status() -> str:
    raw = read("docs/features.json")
    if not raw:
        return "docs/features.json is missing. Restore it from git."
    features = json.loads(raw)
    phases = sorted({feature["phase"] for feature in features})
    counts = {
        phase: [feature["passes"] for feature in features if feature["phase"] == phase]
        for phase in phases
    }
    lines = [f"Phase {phase}: {sum(done)} of {len(done)}" for phase, done in counts.items()]
    return "Tested and passing\n" + "\n".join(lines)


def git(*args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(ROOT), *args], capture_output=True, text=True, check=False
    )
    return result.stdout.rstrip() if result.returncode == 0 else ""


def git_status() -> str:
    if not git("rev-parse", "--git-dir"):
        return "This folder has no git history. Ask the owner before creating one."
    commits = git("log", "--oneline", "-5") or "No commits yet."
    changed = git("status", "--short").splitlines()
    if not changed:
        return f"{commits}\nNothing uncommitted."
    more = len(changed) - MAX_FILES_SHOWN
    shown = "\n".join(changed[:MAX_FILES_SHOWN]) + (f"\n...and {more} more" if more > 0 else "")
    return f"{commits}\nUNFINISHED WORK, look at it before starting anything new:\n{shown}"


def main() -> int:
    progress = read("docs/progress.md")
    parts = {
        "NOW": section(progress, "Now"),
        "WAITING FOR THE OWNER": section(progress, "Waiting for the owner"),
        "PLAN": plan_status(),
        "FEATURES": feature_status(),
        "GIT": git_status(),
    }
    print("Learnosaur: where things stand\n")
    print("\n\n".join(f"{title}\n{body}" for title, body in parts.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
