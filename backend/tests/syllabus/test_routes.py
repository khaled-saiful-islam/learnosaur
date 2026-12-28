"""What a parent gets, and who gets nothing."""

from pathlib import Path
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.syllabus.models import Objective, SyllabusEdition
from tests.helpers import Kid, enter, hand_over
from tests.syllabus.dinosaur import BONES, NOTICE, STOMPS, TAILS, load_files, small, syllabus

MATHS = "/api/syllabus/maths"


def codes(body: Any) -> dict[str, dict[str, list[str]]]:
    return {
        area["name"]: {
            topic["name"]: [it["code"] for it in topic["objectives"]] for topic in area["topics"]
        }
        for area in body["areas"]
    }


async def test_a_parent_reads_the_list_for_a_year(
    tmp_path: Path, parent_client: AsyncClient
) -> None:
    """Exactly what the screens are built against, in the order of the file."""
    await load_files(tmp_path, dino=syllabus())
    reply = await parent_client.get(MATHS, params={"year": 1})
    assert reply.status_code == 200
    assert reply.json() == {
        "curriculum": "Dinosaur School",
        "edition": "First egg, 2026",
        "notice": NOTICE,
        "subject": "maths",
        "year": 1,
        "areas": [
            {
                "name": "Moving",
                "topics": [
                    {
                        "name": "Tails and feet",
                        "objectives": [
                            {"code": "1Dd.02", "words": TAILS["words"], "practice": "together"},
                            {"code": "1Dd.01", "words": STOMPS["words"], "practice": "game"},
                        ],
                    }
                ],
            },
            {
                "name": "Digging",
                "topics": [
                    {
                        "name": "Bones",
                        "objectives": [
                            {"code": "1Db.01", "words": BONES["words"], "practice": "game"}
                        ],
                    }
                ],
            },
        ],
    }


@pytest.mark.parametrize(
    ("year", "expected"),
    [
        (2, {"Moving": {"Tails and feet": ["1Dd.02"]}, "Digging": {"A hole": ["2Dh.01"]}}),
        (3, {"Moving": {"Noise": ["3Dr.01"]}}),
        (6, {}),
    ],
)
async def test_each_year_has_only_its_own(
    tmp_path: Path, parent_client: AsyncClient, year: int, expected: Any
) -> None:
    await load_files(tmp_path, dino=syllabus())
    reply = await parent_client.get(MATHS, params={"year": year})
    assert reply.status_code == 200
    assert (reply.json()["year"], codes(reply.json())) == (year, expected)


@pytest.mark.parametrize("person", ["guest", "device", "child"])
async def test_nobody_else_reads_it(
    tmp_path: Path, parent_client: AsyncClient, kid: Kid, person: str
) -> None:
    await load_files(tmp_path, dino=syllabus())
    if person == "guest":
        parent_client.cookies.clear()
    else:
        await hand_over(parent_client)
    if person == "child":
        await enter(parent_client, kid)
    for path in (MATHS, "/api/syllabus/stomping"):
        reply = await parent_client.get(path, params={"year": 1})
        assert reply.status_code == (401 if person == "guest" else 403)
        assert "Dinosaur" not in reply.text


@pytest.mark.parametrize(
    ("path", "field"),
    [
        ("/api/syllabus/stomping?year=1", "subject"),
        ("/api/syllabus/Maths?year=1", "subject"),
        (f"{MATHS}?year=0", "year"),
        (f"{MATHS}?year=7", "year"),
        (f"{MATHS}?year=three", "year"),
        (MATHS, "year"),
    ],
)
async def test_a_subject_or_year_that_does_not_exist(
    parent_client: AsyncClient, path: str, field: str
) -> None:
    reply = await parent_client.get(path)
    assert (reply.status_code, reply.json()["fields"]) == (422, [field])


async def test_a_subject_without_a_list_yet(tmp_path: Path, parent_client: AsyncClient) -> None:
    await load_files(tmp_path, dino=syllabus())
    reply = await parent_client.get("/api/syllabus/science", params={"year": 1})
    assert reply.status_code == 404
    assert reply.json() == {"detail": "The list for this subject isn't ready yet."}


async def test_a_subject_on_trial_answers_like_one_without_a_file(
    tmp_path: Path, parent_client: AsyncClient
) -> None:
    """Its list is loaded, and nothing tells a parent so: not in any year, nor beside Maths."""
    trial = syllabus(subject="english", offered=False, edition="Second egg", notice="A trial.")
    await load_files(tmp_path, dino=syllabus(), trial=trial)
    for year in range(1, 7):
        on_trial = await parent_client.get("/api/syllabus/english", params={"year": year})
        no_file = await parent_client.get("/api/syllabus/science", params={"year": year})
        assert (on_trial.status_code, on_trial.json()) == (no_file.status_code, no_file.json())
        assert on_trial.status_code == 404
        maths = await parent_client.get(MATHS, params={"year": year})
        assert (maths.json()["subject"], maths.json()["edition"]) == ("maths", "First egg, 2026")


async def test_a_second_curriculum_needs_no_code_and_parents_do_not_see_it(
    tmp_path: Path, parent_client: AsyncClient, db: AsyncSession
) -> None:
    """The steps of CURR-3."""
    await load_files(tmp_path, dino=syllabus())
    before = (await parent_client.get(MATHS, params={"year": 1})).json()

    fossils = {
        "curriculum": {"id": "fossil-school", "name": "Fossil School"},
        "edition": "Old stone",
        "offered": False,
    }
    await load_files(
        tmp_path,
        fossils=small({**BONES, "code": "1Fb.01"}, **fossils),
        fossils_too=small({**BONES, "code": "1Fs.01"}, subject="stones", **fossils),
        fossils_science=small({**BONES, "code": "1Fc.01"}, subject="science", **fossils),
    )
    found = await db.execute(
        select(SyllabusEdition.subject, Objective.code)
        .join(Objective, Objective.edition_id == SyllabusEdition.id)
        .where(SyllabusEdition.curriculum_id == "fossil-school")
        .order_by(Objective.code)
    )
    assert [tuple(row) for row in found] == [
        ("maths", "1Fb.01"),
        ("science", "1Fc.01"),
        ("stones", "1Fs.01"),
    ]

    assert (await parent_client.get(MATHS, params={"year": 1})).json() == before
    for subject in ("english", "science", "computing", "humanities"):
        reply = await parent_client.get(f"/api/syllabus/{subject}", params={"year": 1})
        assert reply.status_code == 404
        assert "Fossil" not in reply.text


async def test_a_corrected_list_shows_at_once(tmp_path: Path, parent_client: AsyncClient) -> None:
    await load_files(tmp_path, dino=small(TAILS, STOMPS))
    await load_files(tmp_path, dino=small(STOMPS, {**TAILS, "words": "Swing a tail twice"}))
    body = (await parent_client.get(MATHS, params={"year": 1})).json()
    assert codes(body) == {"Moving": {"Tails and feet": ["1Dd.01", "1Dd.02"]}}
    objectives = body["areas"][0]["topics"][0]["objectives"]
    assert objectives[1]["words"] == "Swing a tail twice"
