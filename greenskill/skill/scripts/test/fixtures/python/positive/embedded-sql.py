def load(cursor):
    return cursor.execute("""
        SELECT name, score
        FROM items
        ORDER BY score
    """).fetchall()
