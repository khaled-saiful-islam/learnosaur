"""Stars reward learning, never time spent (CHILD-4)."""


def stars_for(first_time_right: int, items: int) -> int:
    """3 for everything right first time, 2 for at least 6 in 10, 1 for finishing."""
    if first_time_right == items:
        return 3
    return 2 if first_time_right * 10 >= items * 6 else 1
