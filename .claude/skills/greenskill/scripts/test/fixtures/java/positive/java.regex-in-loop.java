void check(List<String> labels) {
    labels.forEach(label -> {
        use(Pattern.compile("^a").matcher(label));
    });
}
