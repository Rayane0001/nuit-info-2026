String checksumInput(int parts) {
    StringBuilder result = new StringBuilder(parts);
    for (int i = 0; i < parts; i++) {
        result.append(i % 10);
    }
    return result.toString();
}
