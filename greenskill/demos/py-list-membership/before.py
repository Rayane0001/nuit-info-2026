#!/usr/bin/env python3
"""Anti-pattern: `x in list` inside a loop → O(n) per lookup."""

HAYSTACK_SIZE = 25_000
NEEDLES = 8_000

haystack = list(range(HAYSTACK_SIZE))
needles = [(i * 3) % (HAYSTACK_SIZE * 2) for i in range(NEEDLES)]

found = 0
for needle in needles:
    if needle in haystack:
        found += 1

print(f"{HAYSTACK_SIZE} {NEEDLES} {found}")
