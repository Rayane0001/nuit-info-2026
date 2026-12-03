ResultSet fetchPage(Statement statement) throws SQLException {
    return statement.executeQuery("SELECT name FROM items ORDER BY id FETCH FIRST 10 ROWS ONLY");
}
