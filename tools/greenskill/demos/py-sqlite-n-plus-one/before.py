#!/usr/bin/env python3
"""Anti-pattern: one SELECT per id (N+1 / chatty queries) against sqlite3."""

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

rows = []
for item_id in range(1, ROWS + 1):
    cur = conn.execute(
        "SELECT id, name, score FROM items WHERE id = ?",
        (item_id,),
    )
    row = cur.fetchone()
    if row is None:
        raise SystemExit(f"missing id {item_id}")
    rows.append(row)

conn.close()
total = sum(score for _, _, score in rows)
print(f"{len(rows)} {total} {rows[0][1]} {rows[-1][1]}")
