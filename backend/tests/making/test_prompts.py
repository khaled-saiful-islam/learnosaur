"""What we ask the AI, for each subject. For Maths it's still what we tried and counted."""

from hashlib import sha256
from pathlib import Path
from typing import get_args

import pytest

from app.making.prompts import PromptError, Prompts, only_for, prompts_for, read_prompts
from app.values import Subject

SUBJECTS: tuple[Subject, ...] = get_args(Subject)

# On 2026-12-28, before the first line for another subject. Every number of our Maths trials belongs
# to these. If you change what Maths gets, run the Maths trial again, and only then change these.
MATHS = {
    "match": "8b496dc57ccc465a1dd5b2ace519b4cb35586244a16f28dcd6466479b74b8d45",
    "order": "9ab7611c46bbc9b9ecb9a5e6ee9f581cb68cd530d7382c4114045b19d47b7399",
    "quick": "465c76501f1eed85ed3e03a0900355e12366fc7fc6a51791dbd5159ade8cf4e2",
    "read": "2da9a2bdda84bb7e0f9a980ffc22f1f6efd7fbcf1e11c36d71cc2c6b4aee074f",
    "reasons": "3160902a86035ea223be52089cf1ad82af93e763c162c3711e0a0e19bea9af82",
    "solve": "fb0646e161548b99692f9afca00e18a9ddffd728ba2c3062373187e6b74fc70b",
    "sort": "3dcbc004aff2a2e17865b135a6c3ab9fb51f6ef7523a379a24fb6a94deb2d900",
    "spot": "b7dfd5e2bd7757db12d2b3f939c5ff6ab9820dc89bfbed963af9c9436d749fe7",
    "write": "0489d7f4a1ce2b1dfbd9fa3f5dde714b0403c7534d96fb8767233a955079062d",
}
MATHS_VERSION = "ca5bd48e3302"


def texts(prompts: Prompts) -> dict[str, str]:
    of_all = {name: getattr(prompts, name) for name in ("read", "write", "solve", "reasons")}
    return of_all | {str(name): text for name, text in prompts.kinds.items()}


def test_what_maths_gets_is_the_same_to_the_letter() -> None:
    sent = texts(prompts_for("maths"))
    assert {name: sha256(it.encode()).hexdigest() for name, it in sent.items()} == MATHS
    assert prompts_for("maths").version == MATHS_VERSION


@pytest.mark.parametrize("subject", SUBJECTS)
def test_no_tag_ever_reaches_the_ai(subject: Subject) -> None:
    for text in texts(prompts_for(subject)).values():
        assert text.strip()
        assert not any(f"[{it}" in text for it in SUBJECTS)
        assert "\n\n\n" not in text


def test_other_subjects_hear_nothing_about_sums() -> None:
    # What a parent asks for is read with the same words for all.
    english = "\n".join(it for name, it in texts(prompts_for("english")).items() if name != "read")
    for only_maths in ("7 + 5, 12 − 4", "times tables from 1 to 10", "For rounding, halfway"):
        assert only_maths in "\n".join(texts(prompts_for("maths")).values())
        assert only_maths not in english


def test_each_subject_has_its_own_version() -> None:
    assert len(prompts_for("english").version) == 12
    assert prompts_for("english").version != MATHS_VERSION


PROMPT = """\
You write games.

[english] Look at the letters,
and at the sounds.

## Every question

- It has one answer.
- [maths] Write sums
  with spaces.
- [english, computing] Capitals count.
- It's true.

[science] Only facts.
"""


@pytest.mark.parametrize(
    ("subject", "expected"),
    [
        (
            "maths",
            "You write games.\n\n## Every question\n\n- It has one answer.\n- Write sums\n"
            "  with spaces.\n- It's true.\n",
        ),
        (
            "english",
            "You write games.\n\nLook at the letters,\nand at the sounds.\n\n## Every question\n\n"
            "- It has one answer.\n- Capitals count.\n- It's true.\n",
        ),
        (
            "computing",
            "You write games.\n\n## Every question\n\n- It has one answer.\n- Capitals count.\n"
            "- It's true.\n",
        ),
        (
            "science",
            "You write games.\n\n## Every question\n\n- It has one answer.\n- It's true.\n\n"
            "Only facts.\n",
        ),
    ],
)
def test_a_line_with_a_tag_is_only_for_those_subjects(subject: Subject, expected: str) -> None:
    assert only_for(subject, PROMPT) == expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("[english] A\n\nB\n", "B\n"),
        ("A\n\n- [english] B\n- [science] C\n\nD\n", "A\n\nD\n"),
        ("A\n\n[english] ## B\n\n[english] C\n\nD\n", "A\n\nD\n"),
        ("A\n\n[maths]B\n", "A\n\nB\n"),
        ('A\n\n{"right": ["B"]}\n- `right` is [].\n', 'A\n\n{"right": ["B"]}\n- `right` is [].\n'),
        # Nothing was left out here, so it stays as somebody wrote it.
        ("A\n\n\nB", "A\n\n\nB"),
    ],
)
def test_what_is_left_looks_as_if_nothing_had_been_there(text: str, expected: str) -> None:
    assert only_for("maths", text) == expected


@pytest.mark.parametrize(
    "line",
    [
        "- [englsh] Capitals count.",
        "[music] Listen.",
        "- [English] Capitals count.",
        "- [english, art] Capitals count.",
        "- [english,] Capitals count.",
        "- [] Capitals count.",
        # In a place where nobody would take it out, so the AI would get to read it
        "- Capitals count. [english]",
        "## [english] Words",
        "  - [english] Capitals count.",
    ],
)
def test_a_tag_nobody_can_use_stops_the_app(tmp_path: Path, line: str) -> None:
    for name in MATHS:
        (tmp_path / f"{name}.md").write_text("Be kind.\n")
    assert read_prompts(tmp_path)["english"].write == "Be kind.\n"
    (tmp_path / "write.md").write_text(f"Be kind.\n\n{line}\n")
    with pytest.raises(PromptError, match=r"write\.md, line 3"):
        read_prompts(tmp_path)
