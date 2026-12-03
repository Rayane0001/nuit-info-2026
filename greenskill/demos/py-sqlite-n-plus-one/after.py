#!/usr/bin/env python3
"""Fix: one full SELECT instead of a query per id when every row is needed."""

import sqlite3

ROWS = 100_000

conn = sqlite3.connect(":memory:")
conn.execute(
    "CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score INTEGER NOT NULL)"
)
conn.executemany(
    "INSERT INTO items(id, name, score) VALUES (?, ?, ?)",
    [(i, f"item-{i}", (i * 7) % 97) for i in range(1, ROWS + 1)],
)
conn.commit()

rows = conn.execute("SELECT id, name, score FROM items ORDER BY id").fetchall()
if len(rows) != ROWS:
    raise SystemExit(f"expected {ROWS} rows, got {len(rows)}")

conn.close()
total = sum(score for _, _, score in rows)
print(f"{len(rows)} {total} {rows[0][1]} {rows[-1][1]}")
