void process_all(void) {
    while (next()) {
        char *data = malloc(128);
        use(data);
        free(data);
    }
}
