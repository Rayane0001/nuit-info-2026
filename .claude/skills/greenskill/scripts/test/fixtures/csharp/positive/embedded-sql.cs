IEnumerable<Item> Read(IDbConnection connection) {
    return connection.Query<Item>(@"
        SELECT id, name
        FROM items
        ORDER BY id");
}
