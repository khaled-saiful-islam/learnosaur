#!/usr/bin/env python3
"""Check that the project docs are consistent.

Usage: python3 scripts/check_docs.py
Prints "Docs OK" and exits 0, or lists every problem with its fix and exits 1.
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "node_modules", ".venv", "dist", "build"}
MAX_AGENTS_LINES = 100
STATUSES = {"Confirmed", "Decided by lead", "Proposed"}
PROGRESS_HEADINGS = ("Now", "Waiting for the owner", "Good to know")
FEATURES_FILE = "docs/features.json"
FEATURE_KEYS = {"id", "phase", "steps", "passes"}

ID = r"(?:ACC|MAKE|SHARE|CHILD|GAME|CURR|QUAL|SAFE|COST|BANK)-\d+"
ID_PATTERN = re.compile(rf"\b{ID}\b")
REQUIREMENT_ROW = re.compile(rf"^\|\s*({ID})\s*\|.*\|\s*([^|]*?)\s*\|\s*$", re.MULTILINE)
DECISION_ROW = re.compile(r"^\|\s*(D-\d+)\s*\|", re.MULTILINE)
DECISION_HEADING = re.compile(r"^## (D-\d+)\b", re.MULTILINE)
APPROVAL = re.compile(r"^\*\*Approved:\*\* (?:no$|yes, \d{4}-\d{2}-\d{2}$)", re.MULTILINE)
PHASE = re.compile(r"^## Phase (\d+):.*?$(.*?)(?=^## |\Z)", re.MULTILINE | re.DOTALL)
COVERS = re.compile(r"^- \*\*Covers:\*\* (.+)$", re.MULTILINE)
LINK = re.compile(r"\[[^\]]*\]\(([^)\s]+)\)")
EXTERNAL = ("http://", "https://", "mailto:", "#")


def read_docs() -> dict[Path, str]:
    paths = (
        path
        for path in sorted(ROOT.rglob("*.md"))
        if not SKIP_DIRS.intersection(path.relative_to(ROOT).parts)
    )
    return {path: path.read_text(encoding="utf-8") for path in paths}


def local_links(text: str) -> list[str]:
    targets = LINK.findall(text)
    return [t.split("#")[0] for t in targets if not t.startswith(EXTERNAL)]


def check_links(docs: dict[Path, str]) -> list[str]:
    return [
        f"{path.relative_to(ROOT)}: link to '{target}' is broken. Fix the path or remove it."
        for path, text in docs.items()
        for target in local_links(text)
        if not (path.parent / target).exists()
    ]


def check_requirements(docs: dict[Path, str]) -> list[str]:
    rows = REQUIREMENT_ROW.findall(docs.get(ROOT / "docs/requirements.md", ""))
    if not rows:
        return ["docs/requirements.md: no requirements found. Restore the file or its tables."]
    counts = Counter(req_id for req_id, _ in rows)
    repeated = [
        f"docs/requirements.md: {req_id} is used {count} times. Give each requirement its own ID."
        for req_id, count in counts.items()
        if count > 1
    ]
    bad_status = [
        f"docs/requirements.md: {req_id} has status '{status}'. Use one of {sorted(STATUSES)}."
        for req_id, status in rows
        if status not in STATUSES
    ]
    unknown = [
        f"{path.relative_to(ROOT)}: {req_id} isn't in docs/requirements.md. Correct the ID or add it."
        for path, text in docs.items()
        for req_id in sorted(set(ID_PATTERN.findall(text)) - set(counts))
    ]
    return repeated + bad_status + unknown


def finished_in(docs: dict[Path, str]) -> list[tuple[str, int]]:
    """Each requirement on a 'Covers' line of the build plan, with its phase."""
    phases = PHASE.findall(docs.get(ROOT / "docs/build-plan.md", ""))
    return [
        (req_id, int(number))
        for number, body in phases
        for line in COVERS.findall(body)
        for req_id in ID_PATTERN.findall(line)
    ]


def check_plan_coverage(docs: dict[Path, str]) -> list[str]:
    counts = Counter(req_id for req_id, _ in finished_in(docs))
    rows = REQUIREMENT_ROW.findall(docs.get(ROOT / "docs/requirements.md", ""))
    return [
        f"docs/build-plan.md: {req_id} is on {counts[req_id]} 'Covers' lines. "
        "Put it on exactly one: the phase that finishes it."
        for req_id, status in rows
        if status != "Proposed" and counts[req_id] != 1
    ]


def feature_problem(feature: object, phases: dict[str, int]) -> str:
    """What's wrong with one entry in the feature list, or an empty string."""
    if not isinstance(feature, dict) or set(feature) != FEATURE_KEYS:
        return f"needs exactly these keys: {sorted(FEATURE_KEYS)}."
    if feature["id"] not in phases:
        return "isn't on a 'Covers' line in docs/build-plan.md. Correct the ID."
    if feature["phase"] != phases[feature["id"]]:
        return f"is in phase {feature['phase']}, but the build plan says {phases[feature['id']]}."
    steps = feature["steps"]
    if not isinstance(steps, list) or not steps or not all(isinstance(s, str) and s for s in steps):
        return "needs at least one test step."
    return "" if isinstance(feature["passes"], bool) else "needs 'passes' to be true or false."


def check_features(docs: dict[Path, str]) -> list[str]:
    path = ROOT / FEATURES_FILE
    if not path.exists():
        return [f"{FEATURES_FILE}: missing. Restore it from git."]
    try:
        features = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as error:
        return [f"{FEATURES_FILE}: not valid JSON ({error}). Fix it or restore it from git."]
    if not isinstance(features, list):
        return [f"{FEATURES_FILE}: must be a list of features. Restore it from git."]
    phases = dict(finished_in(docs))
    names = [f.get("id", "?") if isinstance(f, dict) else "?" for f in features]
    wrong = [
        f"{FEATURES_FILE}: {name} {problem}"
        for name, feature in zip(names, features)
        if (problem := feature_problem(feature, phases))
    ]
    uneven = [
        f"{FEATURES_FILE}: {req_id} is listed {names.count(req_id)} times. List it exactly once."
        for req_id in phases
        if names.count(req_id) != 1
    ]
    return wrong + uneven


def check_plan_approval(docs: dict[Path, str]) -> list[str]:
    return [
        f"{path.relative_to(ROOT)}: add a line '**Approved:** no' or '**Approved:** yes, <date>'."
        for path, text in docs.items()
        if path.parent == ROOT / "docs/plans" and not APPROVAL.search(text)
    ]


def check_progress(docs: dict[Path, str]) -> list[str]:
    text = docs.get(ROOT / "docs/progress.md", "")
    return [
        f"docs/progress.md: '## {heading}' is missing. scripts/resume.py needs it."
        for heading in PROGRESS_HEADINGS
        if f"\n## {heading}\n" not in text
    ]


def check_decisions(docs: dict[Path, str]) -> list[str]:
    text = docs.get(ROOT / "docs/decisions.md", "")
    listed, explained = set(DECISION_ROW.findall(text)), set(DECISION_HEADING.findall(text))
    if not listed:
        return ["docs/decisions.md: no decisions found. Restore the file or its table."]
    return [
        f"docs/decisions.md: {item} must be in both the table and its own section."
        for item in sorted(listed ^ explained)
    ]


def check_agents_length(docs: dict[Path, str]) -> list[str]:
    lines = len(docs.get(ROOT / "AGENTS.md", "").splitlines())
    if lines == 0:
        return ["AGENTS.md: missing or empty. Restore it."]
    if lines > MAX_AGENTS_LINES:
        return [f"AGENTS.md: {lines} lines, limit {MAX_AGENTS_LINES}. Move detail into docs/."]
    return []


def check_readme_index(docs: dict[Path, str]) -> list[str]:
    linked = set(local_links(docs.get(ROOT / "README.md", "")))
    names = (path.relative_to(ROOT).as_posix() for path in docs)
    return [
        f"README.md: {name} isn't listed. Add it to 'Find your way around'."
        for name in names
        if name.startswith("docs/") and name not in linked
    ]


def main() -> int:
    docs = read_docs()
    checks = (
        check_links,
        check_requirements,
        check_plan_coverage,
        check_features,
        check_plan_approval,
        check_progress,
        check_decisions,
        check_agents_length,
        check_readme_index,
    )
    problems = [problem for check in checks for problem in check(docs)]
    if problems:
        print(f"{len(problems)} problem(s) in the docs:")
        print("\n".join(f"- {problem}" for problem in problems))
        return 1
    print("Docs OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
