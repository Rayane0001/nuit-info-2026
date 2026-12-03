String checksumInput(int parts) {
    String result = "";
    for (int i = 0; i < parts; i++) {
        result = result + (i % 10);
    }
    return result;
}
