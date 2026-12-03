void keep(List<String> values) {
    ArrayList<String> items = new ArrayList<>();
    for (String value : values) {
        if (items.contains(value)) use(value);
    }
}
