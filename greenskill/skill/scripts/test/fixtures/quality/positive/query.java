import java.sql.PreparedStatement;

void load(PreparedStatement request, List<Long> ids) throws SQLException {
    for (long id : ids) {
        request.setLong(1, id);
        try (var rows = request.executeQuery()) {
            consume(rows);
        }
    }
}
