void decode_all(const struct Item *items, size_t count) {
    for (size_t i = 0; i < count; i++) {
        char *scratch = malloc(4096);
        if (!scratch) abort();
        decode(items[i], scratch);
        free(scratch);
    }
}
