#!/usr/bin/env python3
"""Run a command that needs the whole computer, after any other copy of the project has finished.

Usage: python3 scripts/wait_turn.py make e2e-now

Two sets of browser tests at once run out of memory, and then fail for no reason. The lock belongs
to this process, so it's never left behind, even if a run is stopped halfway.
"""

import fcntl
import subprocess
import sys
import tempfile
from pathlib import Path

LOCK = Path(tempfile.gettempdir()) / "learnosaur-browser-tests.lock"


def main(command: list[str]) -> int:
    if not command:
        print(__doc__)
        return 2
    with LOCK.open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("Another copy is running its browser tests. Waiting for our turn...", flush=True)
            fcntl.flock(lock, fcntl.LOCK_EX)
        return subprocess.run(command, check=False).returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
