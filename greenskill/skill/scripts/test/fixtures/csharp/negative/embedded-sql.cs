IEnumerable<Item> Find(IDbConnection connection, string name) {
    return connection.Query<Item>(
        "SELECT id, name FROM items WHERE name = @name",
        new { name });
}
