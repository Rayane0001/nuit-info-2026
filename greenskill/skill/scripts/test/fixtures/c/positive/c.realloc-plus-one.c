char *collect(char *data, size_t n) {
    while (next()) {
        char *grown = realloc(data, n + 1);
        if (!grown) break;
        data = grown;
        data[n++] = read_byte();
    }
    return data;
}
