void load_items(struct Item *items, size_t count) {
    for (size_t i = 0; i < count; i++) {
        items[i].data = malloc(items[i].size);
        if (!items[i].data) abort();
        read_item(&items[i]);
    }
}

void dispose_items(struct Item *items, size_t count) {
    for (size_t i = 0; i < count; i++) {
        free(items[i].data);
    }
}
