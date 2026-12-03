ResultSet fetchAll(Statement statement) throws SQLException {
    return statement.executeQuery("""
        SELECT id, name
        FROM items
        ORDER BY id
        """);
}
