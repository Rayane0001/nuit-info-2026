string Headline(IEnumerable<string> items) {
    string result = "";
    foreach (var item in items) {
        result = result + item;
    }
    return result;
}
