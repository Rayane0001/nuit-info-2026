void supply(int count) {
    for (int i = 0; i < count; i++) {
        use(new Integer(i));
    }
}
