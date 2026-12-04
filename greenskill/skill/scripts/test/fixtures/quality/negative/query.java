record MenuIndex(List<MenuEntry> entries) {
    List<MenuEntry> executeQuery(String prefix) {
        return entries.stream().filter(e -> e.name().startsWith(prefix)).toList();
    }
}

void load(MenuIndex index, List<String> categories) {
    for (String category : categories) {
        show(index.executeQuery(category));
    }
}
