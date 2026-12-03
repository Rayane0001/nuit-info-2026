unsigned int checksum(const char *text) {
    unsigned int sum = 0;
    for (size_t i = 0; i < strlen(text); i++) {
        sum += (unsigned char)text[i];
    }
    return sum;
}
