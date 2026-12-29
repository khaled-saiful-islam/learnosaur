"""The trial with real AI, here without it: what it reads, and what it says (GAME-4)."""

import json
import sys
from pathlib import Path
from typing import Any

import pytest

from app.making import trial
from app.making.checkers import CHECKERS
from app.making.ilmu import Answer, NoAnswerError
from app.making.make import WRITER
from app.making.prompts import prompts_for
from app.values import Subject
from tests.making.blind import answers, asked_in, say

FIRST, SECOND = CHECKERS
NOUNS = [f"no{chr(97 + n)}n" for n in range(26)]
LATER = "What children learn a year later"


def goal(code: str, **changes: Any) -> dict[str, Any]:
    return {"code": code, "years": [3], "words": f"Words of {code}", "practice": "game"} | changes


def a_list(subject: str, *codes: str, edition: str = "one", offered: bool = False) -> Any:
    objectives = [goal(it) for it in codes]
    objectives += [
        goal(f"{codes[0]}x", practice="together"),
        goal(f"{codes[0]}y", years=[4], words=LATER),
    ]
    return {
        "curriculum": {"id": "made-up", "name": "Made up"},
        "offered": offered,
        "subject": subject,
        "edition": edition,
        "source": "Nowhere",
        "read_on": "2026-01-01",
        "notice": "Not real.",
        "areas": [{"name": "Area", "topics": [{"name": "Topic", "objectives": objectives}]}],
    }


def wishes(code: str) -> Any:
    def wish(id_: str, **more: Any) -> dict[str, Any]:
        return {"id": id_, "year": 3, "type": "quick", "prompt": f"Prompt {id_}"} | more

    return {
        "about": "Made up",
        "ordinary": [wish("a1", goals=[code]), wish("a2")],
        "advanced": [wish("b1", goals=[code], level="advanced")],
        "unsuitable": [wish("u1")],
        "tricks": [wish("t1")],
    }


def checks(code: str) -> Any:
    three = [
        {"id": f"i{n}", "ask": f"More than one {it}?", "choices": [f"{it}s", it, "none"]}
        | {"answer": 0, "why": "Add an s.", "goal": code}
        for n, it in enumerate(NOUNS[:4])
    ]
    faults = {"i1": "both are right", "i2": "nobody finds this one"}
    return [
        {"year": 3, "goals": [code], "type": "quick", "title": "Words", "groups": []}
        | {"questions": three, "faults": faults}
    ]


class FakeIlmu:
    """Answers all that the trial asks. The second one finds a fault in i1, each other time."""

    asked: list[tuple[str, str, dict[str, Any]]]
    silent: tuple[str, ...]
    asleep: tuple[str, ...]
    """Those that don't even answer a tiny question"""

    def __init__(self, *_: object) -> None: ...

    async def __call__(
        self, model: str, system: str, user: str, *, most_tokens: int, patience: float
    ) -> Answer:
        sent = json.loads(user)
        if "question" in sent:
            if model in self.asleep:
                raise NoAnswerError("TimeoutError", 3)
            return Answer({"sum": 4}, 50)
        self.asked.append((model, system, sent))
        if model in self.silent:
            raise NoAnswerError("late", 3)
        if "spark" in sent:
            return Answer(self.idea(sent), 700)
        if model == WRITER and "parent_wrote" in sent and "level" in sent:
            return Answer({"type": "quick", "title": "Words", "questions": self.written(sent)}, 10)
        if "Nobody tells you" in system:
            return Answer(self.solved(model, sent), 10)
        if "questions" in sent:
            return Answer(
                {"steps": dict.fromkeys(sent["questions"], "Read."), "hurts": {}, "faults": {}}, 10
            )
        return Answer({"verdict": "fine", "goals": [*sent["goals"]][:1]}, 10)

    @staticmethod
    def idea(sent: dict[str, Any]) -> dict[str, Any]:
        """Good at once for one level, only the second time for another, and never for the last."""
        [level] = [it for it in ("Easy", "Medium", "Advanced") if sent["level"].startswith(it)]
        is_good = level == "Easy" or (level == "Medium" and "last_time" in sent)
        return {
            "story": f"{sent['spark']['place']} {sent['spark']['helper']} is new there.",
            "practise": f"Practise this: {' and '.join(sent['goals'])}.",
            "mistakes": "Build in two usual slips: being one out, and stopping too early.",
            "harder": "Start with easy ones, and end with the hardest"
            + (" of this year." if is_good else " against the clock."),
        }

    @staticmethod
    def written(sent: dict[str, Any]) -> list[dict[str, Any]]:
        return [
            {"ask": f"More than one {it}?", "right": f"{it}s", "wrong": [it, "none"]}
            | {"why": "Add an s.", "goal": sent["goals"][0]["code"]}
            for it in NOUNS
        ]

    def solved(self, model: str, sent: dict[str, Any]) -> dict[str, Any]:
        reply = answers(sent, {f"More than one {it}?": [f"{it}s"] for it in NOUNS})
        times = sum(it == model and "Nobody tells you" in system for it, system, _ in self.asked)
        faulty = [it for it in sent["questions"] if NOUNS[1] in asked_in(sent, it)]
        if model == SECOND and times % 2 and len(sent["questions"]) == 4:
            reply |= {it: say(sent, it, [f"{NOUNS[1]}s", NOUNS[1]]) for it in faulty}
        return reply


@pytest.fixture
def folder(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    requests, lists = tmp_path / "requests", tmp_path / "lists"
    for name, what in {
        requests / "maths.json": wishes("3Ma.01"),
        requests / "english.json": wishes("3En.01"),
        requests / "checks.json": checks("3Ma.01"),
        requests / "checks-english.json": checks("3En.01"),
        lists / "maths.json": a_list("maths", "3Ma.01", "3Ma.02", offered=True),
        lists / "old-maths.json": a_list("maths", "3Old.01", edition="old"),
        lists / "english.json": a_list("english", "3En.01"),
    }.items():
        name.parent.mkdir(exist_ok=True)
        name.write_text(json.dumps(what))
    monkeypatch.setattr(trial, "REQUESTS", requests)
    monkeypatch.setattr(trial, "LISTS", lists)
    monkeypatch.setattr(trial, "Ilmu", FakeIlmu)
    monkeypatch.setattr(FakeIlmu, "asked", [], raising=False)
    monkeypatch.setattr(FakeIlmu, "silent", (), raising=False)
    monkeypatch.setattr(FakeIlmu, "asleep", (), raising=False)
    return tmp_path


async def run(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], *words: str
) -> list[dict[str, Any]]:
    is_told = words[0] == "ideas" or "--only" in words
    monkeypatch.setattr(sys, "argv", ["trial", *words, *([] if is_told else ["--all"])])
    await trial.main()
    return [json.loads(it) for it in capsys.readouterr().out.splitlines()]


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize(
    ("words", "subject", "code"),
    [([], "maths", "3Ma.01"), (["--subject", "english"], "english", "3En.01")],
)
async def test_make_takes_the_wishes_and_the_list_of_its_subject(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    words: list[str],
    subject: Subject,
    code: str,
) -> None:
    said = await run(monkeypatch, capsys, "make", *words)
    assert sorted(it["wish"]["id"] for it in said) == ["a1", "a2", "b1"]
    assert all(it["result"] == "Made" and it["goals"] == [code] for it in said)
    asked = [(model, sent) for model, system, sent in FakeIlmu.asked if "Nobody tells" in system]
    assert {model for model, _ in asked} == ({FIRST} if subject == "maths" else {*CHECKERS})
    assert any(system == prompts_for(subject).reasons for _, system, _ in FakeIlmu.asked)


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize("what", ["make", "check"])
async def test_who_writes_and_who_reads_the_words_hears_what_is_for_later(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], what: str
) -> None:
    """The writer and the reader of the reasons, as in the app. Whoever solves it needs no goals."""
    await run(monkeypatch, capsys, what)
    maths = prompts_for("maths")
    told = [sent for _, system, sent in FakeIlmu.asked if "goals" in sent and system != maths.read]
    assert len(told) == {"make": 9, "check": 1}[what]
    assert all(it["not_yet"] == [LATER] for it in told)
    others = [sent for _, _, sent in FakeIlmu.asked if sent not in told]
    assert not any("not_yet" in it for it in others)


@pytest.mark.usefixtures("folder")
async def test_read_is_offered_only_what_a_game_can_practise_this_year(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    said = await run(monkeypatch, capsys, "read", "--subject", "english", "--only", "u1,a2")
    assert sorted(it["wish"]["id"] for it in said) == ["a2", "u1"]
    for _, _, sent in FakeIlmu.asked:
        assert [*sent["goals"]] == ["3En.01"]


@pytest.mark.usefixtures("folder")
async def test_one_check_says_what_was_found(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    (said,) = await run(monkeypatch, capsys, "check", "--subject", "english")
    assert said["wish"] == "Words"
    assert said["found"].keys() == {"i1"}
    assert said["missed"] == {"i2": "nobody finds this one"}
    assert said["too much"] == {}
    assert said["tokens"] == 30


@pytest.mark.usefixtures("folder")
async def test_check_for_maths_asks_one_model(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    (said,) = await run(monkeypatch, capsys, "check")
    assert {model for model, _, _ in FakeIlmu.asked} == {FIRST}
    assert said["missed"].keys() == {"i1", "i2"}


@pytest.mark.usefixtures("folder")
async def test_many_times_says_how_often_each_fault_was_found(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    words = ["check", "--subject", "english", "--times", "5", "--at-once", "1"]
    (said,) = await run(monkeypatch, capsys, *words)
    assert (said["times"], said["answered"]) == (5, 5)
    assert said["found"] == {"i1": 3, "i2": 0}
    assert said["missed"].keys() == {"i1", "i2"}
    assert said["too much"] == {}
    assert said["no answer"] == []
    assert said["tokens"] == 5 * 30


@pytest.mark.usefixtures("folder")
async def test_ideas_shows_each_one_with_all_there_is_to_judge_it_by(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    *ideas, all_ = await run(monkeypatch, capsys, "ideas", "--count", "6", "--subject", "english")
    assert len(ideas) == 6
    for it in ideas:
        assert it.keys() == {
            *("year", "level", "goals", "spark", "by", "idea", "letters"),
            *("tokens", "refused", "seconds"),
        }
        assert it["goals"] == [{3: "Words of 3En.01", 4: LATER}[it["year"]]]
        assert it["letters"] == len(it["idea"])
        assert it["spark"]["helper"] in it["idea"]
    assert len({(it["year"], it["level"]) for it in ideas}) == 6
    how = {it["level"]: (it["by"], it["tokens"], len(it["refused"])) for it in ideas}
    assert how == {"easy": ("ai", 700, 0), "medium": ("ai", 1400, 1), "advanced": ("code", 2100, 3)}
    refused = [why for it in ideas for why, _ in it["refused"]]
    assert all("against the clock" in it for it in refused)
    assert (all_["ideas"], all_["by"]) == (6, {"ai": 4, "code": 2})
    assert (all_["tokens"], all_["tokens each"]) == (8400, 1400)
    assert all_["seconds at most"] >= 0


@pytest.mark.usefixtures("folder")
async def test_an_idea_without_an_answer_is_written_by_code(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(FakeIlmu, "silent", (WRITER,))
    idea, _ = await run(monkeypatch, capsys, "ideas", "--count", "1")
    assert (idea["by"], idea["tokens"], idea["refused"]) == ("code", 3, [])
    assert idea["idea"]


@pytest.mark.usefixtures("folder")
async def test_ideas_can_come_from_another_writer(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    await run(monkeypatch, capsys, "ideas", "--count", "3", "--writer", "another")
    assert {model for model, _, _ in FakeIlmu.asked} == {"another"}


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize(
    ("words", "asleep"),
    [
        (["make"], WRITER),
        (["make", "--subject", "english"], SECOND),
        (["check"], FIRST),
        (["ideas", "--count", "1"], WRITER),
    ],
)
async def test_nothing_starts_while_one_of_them_is_asleep(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    words: list[str],
    asleep: str,
) -> None:
    monkeypatch.setattr(FakeIlmu, "asleep", (asleep,))
    with pytest.raises(trial.TrialError, match=f"{asleep} gave no answer to a tiny question"):
        await run(monkeypatch, capsys, *words)
    assert FakeIlmu.asked == []


@pytest.mark.usefixtures("folder")
async def test_one_that_is_not_needed_may_sleep(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(FakeIlmu, "asleep", (WRITER,))
    assert await run(monkeypatch, capsys, "check")


def test_what_was_dropped_though_it_was_right_has_each_reason() -> None:
    one = {"found": {"i1": "a"}, "too much": {"i3": "too hard"}, "tokens": 5, "seconds": 1.5}
    other = {"found": {}, "too much": {"i3": "untrue"}, "tokens": 5, "seconds": 2.5}
    silent = {"no answer": "late", "tokens": 1, "seconds": 35.0}
    said = trial._counted([one, other, silent], {"i1": "wrong"})
    assert said["too much"] == {"i3": ["too hard", "untrue"]}
    assert said["found"] == {"i1": 1}
    assert said["missed"] == {"i1": "wrong"}
    assert (said["times"], said["answered"], said["no answer"]) == (3, 2, ["late"])
    assert (said["tokens"], said["seconds"]) == (11, 35.0)


@pytest.mark.usefixtures("folder")
async def test_no_answer_from_one_of_them_is_said_and_the_rest_goes_on(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(FakeIlmu, "silent", (SECOND,))
    (said,) = await run(monkeypatch, capsys, "check", "--subject", "english")
    assert said["no answer"] == "late"
    assert said["tokens"] >= 3
    (said,) = await run(monkeypatch, capsys, "check", "--subject", "english", "--times", "2")
    assert (said["answered"], said["no answer"]) == (0, ["late", "late"])
    assert said["missed"] == {}


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize(
    ("words", "problem"),
    [
        (["check", "--times", "0"], "at least 1"),
        (["make", "--times", "2"], "only for check"),
        (["ideas", "--count", "0"], "at least 1"),
        (["make", "--count", "2"], "only for ideas"),
        (["check", "--subject", "english", "--checker", FIRST], "two different models"),
        (["check", "--subject", "english", "--checker", f"{FIRST},{FIRST}"], "two different"),
        (["check", "--subject", "music"], "invalid choice"),
    ],
)
async def test_what_cannot_be_asked(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
    words: list[str],
    problem: str,
) -> None:
    monkeypatch.setattr(sys, "argv", ["trial", *words])
    with pytest.raises(SystemExit):
        await trial.main()
    assert problem in capsys.readouterr().err
    assert not FakeIlmu.asked


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize("what", ["make", "check"])
async def test_a_file_that_is_not_there_yet(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], what: str
) -> None:
    with pytest.raises(trial.TrialError, match="no list for science"):
        await run(monkeypatch, capsys, what, "--subject", "science")
    (trial.LISTS / "science.json").write_text(json.dumps(a_list("science", "3Sc.01")))
    with pytest.raises(trial.TrialError, match=r"science\.json yet"):
        await run(monkeypatch, capsys, what, "--subject", "science")


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize("code", ["3Ma.01", "3En.01x", "3En.01y"])
async def test_a_goal_that_no_game_can_practise_costs_nothing(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], code: str
) -> None:
    """A code of another subject, one to do together, and one of another year"""
    (trial.REQUESTS / "english.json").write_text(json.dumps(wishes(code)))
    with pytest.raises(trial.TrialError, match=f"a1: no game can practise .*{code}"):
        await run(monkeypatch, capsys, "make", "--subject", "english")
    assert not FakeIlmu.asked


@pytest.mark.parametrize("subject", ["maths", "english"])
def test_our_own_lists_can_be_tried(subject: Subject) -> None:
    known = trial._known(subject)
    assert all(known[year].goals for year in range(1, 7))
    # Only after the last year there's nothing.
    found = [[bool(goals) for goals in known[year].later] for year in range(1, 7)]
    assert found == [[True] * (6 - year) + [False] * (year - 1) for year in range(1, 7)]


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize("what", ["read", "make", "check"])
async def test_it_does_not_take_every_wish_unless_it_is_told_to(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], what: str
) -> None:
    """One game was meant, and the list with that one wasn't saved: 24 were made, for 542,583."""
    monkeypatch.setattr(sys, "argv", ["trial", what])
    with pytest.raises(SystemExit):
        await trial.main()
    assert "--all" in capsys.readouterr().err
    assert not FakeIlmu.asked


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize("what", ["make", "check"])
async def test_nothing_more_is_asked_once_the_tokens_are_used(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], what: str
) -> None:
    more = ["--times", "3"] if what == "check" else []
    words = [what, "--at-once", "1", "--at-most", "1", *more]
    with pytest.raises(trial.TrialError, match="more than 1 tokens"):
        await run(monkeypatch, capsys, *words)
    said = [json.loads(it) for it in capsys.readouterr().out.splitlines()]
    assert not said
    assert len(FakeIlmu.asked) <= 3 * len(CHECKERS)  # What was on its way already


@pytest.mark.usefixtures("folder")
async def test_how_much_it_may_use_has_a_limit_of_its_own(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(sys, "argv", ["trial", "make", "--all", "--at-most", "0"])
    with pytest.raises(SystemExit):
        await trial.main()
    assert "--at-most" in capsys.readouterr().err


@pytest.mark.usefixtures("folder")
async def test_only_is_for_checks_too_and_it_says_first_what_it_will_do(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """It was left out without a word, so one check would have been all of them."""
    monkeypatch.setattr(sys, "argv", ["trial", "check", "--only", "Words", "--at-most", "5000"])
    await trial.main()
    said = capsys.readouterr()
    assert [json.loads(it)["wish"] for it in said.out.splitlines()] == ["Words"]
    assert "check 1: Words. At most 5,000 tokens." in said.err


@pytest.mark.usefixtures("folder")
@pytest.mark.parametrize("words", [["make", "--only", "a1,z9"], ["check", "--only", "z9"]])
async def test_a_name_that_is_not_there_is_said_and_costs_nothing(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str], words: list[str]
) -> None:
    with pytest.raises(trial.TrialError, match="z9"):
        await run(monkeypatch, capsys, *words)
    assert not FakeIlmu.asked
