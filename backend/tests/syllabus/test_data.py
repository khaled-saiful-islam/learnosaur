"""The syllabus files themselves: is every objective there, once, in words a parent can read?

The counts come from the document, taken with a script. What each objective means can't be
tested here: QA compares every one with the document (docs/curriculum.md).
"""

import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

import pytest

import app.syllabus
from app.syllabus.load import read_folder

DATA = Path(app.syllabus.__file__).parent / "data"
MATHS = "cambridge-primary-maths-0096.json"
ENGLISH = "cambridge-primary-english-0058.json"
SCIENCE = "cambridge-primary-science-0097.json"
COMPUTING = "cambridge-primary-computing-0059.json"

Raw = dict[str, Any]


def read(name: str) -> Raw:
    raw: Raw = json.loads((DATA / name).read_text(encoding="utf-8"))
    return raw


def topics(name: str) -> list[Raw]:
    return [topic for area in read(name)["areas"] for topic in area["topics"]]


def objectives(name: str) -> list[Raw]:
    return [objective for topic in topics(name) for objective in topic["objectives"]]


def letters_of(code: str) -> str:
    """Nc in 1Nc.01, and SLm in 1SLm.01."""
    return code[1:].split(".")[0]


def skipped_in(name: str) -> dict[str, list[int]]:
    """Where a topic isn't numbered 01, 02, 03 in a year, as the documents do."""
    numbers: dict[str, list[int]] = {}
    for objective in objectives(name):
        start, number = objective["code"].split(".")
        numbers.setdefault(start, []).append(int(number))
    return {k: v for k, v in numbers.items() if v != list(range(1, len(v) + 1))}


def test_the_server_accepts_every_file() -> None:
    """It checks more than the tests below do, and it won't start with a file it refuses."""
    assert {MATHS, ENGLISH, SCIENCE, COMPUTING} <= read_folder(DATA).keys()


def test_maths_has_every_objective_of_every_year() -> None:
    years = Counter(year for objective in objectives(MATHS) for year in objective["years"])
    assert years == {1: 36, 2: 48, 3: 53, 4: 46, 5: 51, 6: 54}


def test_maths_has_every_objective_of_every_topic() -> None:
    """The two letters after the year are the topic: Nc is counting, Gt is time."""
    letters = Counter(letters_of(objective["code"]) for objective in objectives(MATHS))
    assert letters == {
        **{"Nc": 31, "Ni": 47, "Nm": 5, "Np": 28, "Nf": 49},
        **{"Gt": 19, "Gg": 59, "Gp": 17, "Ss": 20, "Sp": 13},
    }


def test_no_number_is_skipped_in_maths() -> None:
    assert skipped_in(MATHS) == {}


def test_a_maths_topic_has_one_kind_of_code() -> None:
    for topic in topics(MATHS):
        codes = [objective["code"] for objective in topic["objectives"]]
        assert [code for code in codes if not re.fullmatch(r"[1-6][A-Z][a-z]\.\d{2}", code)] == []
        assert len({letters_of(code) for code in codes}) == 1, topic["name"]


def test_english_has_every_objective_of_every_year() -> None:
    years = Counter(year for objective in objectives(ENGLISH) for year in objective["years"])
    assert years == {1: 90, 2: 99, 3: 102, 4: 106, 5: 92, 6: 92}


def test_english_has_every_objective_of_every_topic() -> None:
    """R is reading, W is writing and SL is speaking and listening."""
    letters = Counter(letters_of(objective["code"]) for objective in objectives(ENGLISH))
    assert letters == {
        **{"Rw": 21, "Rv": 38, "Rg": 48, "Rs": 21, "Ri": 98, "Ra": 28},
        **{"Ww": 49, "Wv": 32, "Wg": 50, "Ws": 20, "Wc": 42, "Wp": 32},
        **{"SLm": 30, "SLs": 9, "SLg": 24, "SLp": 26, "SLr": 13},
    }


def test_no_number_is_skipped_in_english() -> None:
    assert skipped_in(ENGLISH) == {}


def test_reading_words_ends_with_year_4_in_english() -> None:
    """5Rw.01 is in the document, but only to show what a code looks like."""
    codes = [objective["code"] for objective in objectives(ENGLISH)]
    assert {code[0] for code in codes if letters_of(code) == "Rw"} == {"1", "2", "3", "4"}


def test_an_english_topic_has_one_kind_of_code() -> None:
    seen: list[str] = []
    for topic in topics(ENGLISH):
        codes = [objective["code"] for objective in topic["objectives"]]
        wrong = [it for it in codes if not re.fullmatch(r"[1-6]([RW][a-z]|SL[a-z])\.\d{2}", it)]
        assert wrong == []
        letters = {letters_of(code) for code in codes}
        assert len(letters) == 1, topic["name"]
        seen.extend(letters)
    assert len(set(seen)) == len(seen)


def test_no_game_says_it_practises_speaking() -> None:
    """Speaking and listening to each other is for a parent and a child together (CURR-8)."""
    spoken = [it for it in objectives(ENGLISH) if letters_of(it["code"]).startswith("SL")]
    assert {objective["practice"] for objective in spoken} == {"together"}


def test_science_has_every_objective_of_every_year() -> None:
    years = Counter(year for objective in objectives(SCIENCE) for year in objective["years"])
    assert years == {1: 35, 2: 44, 3: 51, 4: 63, 5: 59, 6: 59}


def test_science_has_every_objective_of_every_topic() -> None:
    """TWS is working scientifically, and SIC is science in context, which has no topics."""
    letters = Counter(letters_of(objective["code"]) for objective in objectives(SCIENCE))
    assert letters == {
        **{"TWSm": 13, "TWSp": 23, "TWSc": 41, "TWSa": 22, "SIC": 27},
        **{"Bs": 20, "Bp": 24, "Be": 13, "Cm": 10, "Cp": 16, "Cc": 14},
        **{"Pf": 22, "Ps": 15, "Pe": 17, "ESp": 17, "ESc": 2, "ESs": 15},
    }


def test_no_number_is_skipped_in_science() -> None:
    assert skipped_in(SCIENCE) == {}


def test_a_science_topic_has_one_kind_of_code() -> None:
    seen: list[str] = []
    for topic in topics(SCIENCE):
        codes = [objective["code"] for objective in topic["objectives"]]
        shape = r"[1-6](TWS[a-z]|[BCP][a-z]|ES[a-z]|SIC)\.\d{2}"
        assert [code for code in codes if not re.fullmatch(shape, code)] == []
        letters = {letters_of(code) for code in codes}
        assert len(letters) == 1, topic["name"]
        seen.extend(letters)
    assert len(set(seen)) == len(seen)


def test_no_game_is_about_growing_up_or_having_a_baby() -> None:
    """The body in puberty, and the parts for having a baby: a parent chooses when to talk."""
    practice = {it["code"]: it["practice"] for it in objectives(SCIENCE)}
    assert (practice["6Bs.03"], practice["6Bp.01"]) == ("together", "together")


def test_computing_has_every_objective_of_every_year() -> None:
    years = Counter(year for objective in objectives(COMPUTING) for year in objective["years"])
    assert years == {1: 28, 2: 31, 3: 36, 4: 39, 5: 41, 6: 40}


def test_computing_has_every_objective_of_every_topic() -> None:
    """CT is thinking in steps, P programming, MD data, DC networks and CS computers and robots."""
    letters = Counter(letters_of(objective["code"]) for objective in objectives(COMPUTING))
    assert letters == {"CT": 47, "P": 56, "MD": 38, "DC": 33, "CS": 41}


def test_no_number_is_skipped_in_computing() -> None:
    assert skipped_in(COMPUTING) == {}


def test_a_computing_topic_has_one_kind_of_code() -> None:
    """The document has five groups and nothing below them, so each area has one topic."""
    seen: list[str] = []
    for topic in topics(COMPUTING):
        codes = [objective["code"] for objective in topic["objectives"]]
        assert [it for it in codes if not re.fullmatch(r"[1-6](CT|P|MD|DC|CS)\.\d{2}", it)] == []
        letters = {letters_of(code) for code in codes}
        assert len(letters) == 1, topic["name"]
        seen.extend(letters)
    assert seen == ["CT", "P", "MD", "DC", "CS"]


def test_no_game_says_it_programs_a_real_device() -> None:
    """A small robot or circuit board has to be there, so a parent and a child do it (CURR-8)."""
    real = {"2P.08", "3P.10", "4P.08", "4P.09", "5P.11", "6P.11"}
    found = {it["code"]: it["practice"] for it in objectives(COMPUTING) if it["code"] in real}
    assert found == dict.fromkeys(real, "together")


def test_a_game_can_practise_at_least_half_of_computing() -> None:
    practice = Counter(objective["practice"] for objective in objectives(COMPUTING))
    assert practice["game"] >= practice["together"]


@pytest.mark.parametrize("name", [path.name for path in sorted(DATA.glob("*.json"))] or [MATHS])
class TestEveryFile:
    def test_a_code_is_there_once(self, name: str) -> None:
        codes = [objective["code"] for objective in objectives(name)]
        assert [code for code, times in Counter(codes).items() if times > 1] == []

    def test_the_words_are_short_and_clean(self, name: str) -> None:
        words = [objective["words"] for objective in objectives(name)]
        assert [line for line in words if len(line) > 120] == []
        assert [line for line in words if line != " ".join(line.split())] == []
        assert [line for line in words if line.endswith(".") or not line[0].isupper()] == []
        for year in range(1, 7):
            of_year = Counter(it["words"] for it in objectives(name) if year in it["years"])
            assert [line for line, times in of_year.items() if times > 1] == []

    def test_no_area_or_topic_is_empty(self, name: str) -> None:
        assert all(area["topics"] for area in read(name)["areas"])
        assert all(topic["objectives"] for topic in topics(name))

    def test_each_is_for_a_game_or_together(self, name: str) -> None:
        assert {objective["practice"] for objective in objectives(name)} <= {"game", "together"}


@pytest.mark.parametrize("name", [path.name for path in sorted(DATA.glob("cambridge-*.json"))])
class TestEveryCambridgeFile:
    def test_a_code_starts_with_its_year(self, name: str) -> None:
        for objective in objectives(name):
            assert int(objective["code"][0]) in objective["years"], objective["code"]

    def test_parents_are_told_whose_words_these_are(self, name: str) -> None:
        """Our own words, and no hint that Cambridge has approved them."""
        notice = read(name)["notice"]
        assert "own words" in notice
        assert "hasn't checked or approved" in notice
