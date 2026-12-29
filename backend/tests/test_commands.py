"""What we start by hand has to know every table, because they link to each other."""

import subprocess
import sys

import pytest

LINKS = """
from app.db import Base
for table in Base.metadata.tables.values():
    [key.column for key in table.foreign_keys]
"""


@pytest.mark.parametrize("name", ["app.tools.demo", "app.syllabus.load", "app.bank.load"])
def test_a_command_by_itself_finds_every_table(name: str) -> None:
    """The tests have imported everything already, so only a new Python can tell."""
    code = f"import {name}\n{LINKS}"
    done = subprocess.run(  # noqa: S603  (Our own words, not anybody's input.)
        [sys.executable, "-c", code], capture_output=True, text=True, check=False
    )
    assert done.returncode == 0, done.stderr[-400:]
