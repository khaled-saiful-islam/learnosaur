"""How many games and ideas a family can ask for, and how long each may take."""

from datetime import timedelta

GAMES_AT_ONCE = 10
A_GAME_COMES_BACK_AFTER = timedelta(hours=24)
# A game that's refused or fails isn't one of the ten, but it costs AI money too.
TRIES_AT_ONCE = 30

# Reading the prompt takes 20 seconds at most, and making the game 115. This is only for when they
# don't keep to that, so it must be longer than both together.
A_BUILD_TAKES_AT_MOST = timedelta(seconds=150)
# Longer than a build can take. So one that hasn't moved for this long was lost: the server stopped.
A_BUILD_IS_LOST_AFTER = timedelta(minutes=3)
# A parent waits for this one with the question still open.
A_CHECK_TAKES_AT_MOST = timedelta(seconds=30)

# Each check of a changed question can cost AI money.
CHECKS_AT_ONCE = 60
A_CHECK_COMES_BACK_AFTER = timedelta(hours=1)

# An idea for a game. After these, code writes them, and a parent doesn't notice (D-33).
IDEAS_AT_ONCE = 30
AN_IDEA_COMES_BACK_AFTER = timedelta(hours=24)
# Two tries together take 14 seconds at most. This is only for when they don't keep to that.
AN_IDEA_TAKES_AT_MOST = timedelta(seconds=15)
