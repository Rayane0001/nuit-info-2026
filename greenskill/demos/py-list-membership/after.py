#!/usr/bin/env python3
"""Fix: convert the haystack to a set once for O(1) membership tests."""

HAYSTACK_SIZE = 25_000
NEEDLES = 8_000

haystack = list(range(HAYSTACK_SIZE))
needles = [(i * 3) % (HAYSTACK_SIZE * 2) for i in range(NEEDLES)]

haystack_set = set(haystack)
found = 0
for needle in needles:
    if needle in haystack_set:
        found += 1

print(f"{HAYSTACK_SIZE} {NEEDLES} {found}")
