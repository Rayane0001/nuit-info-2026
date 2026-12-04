string Headline(IEnumerable<string> items) {
    var result = new StringBuilder();
    foreach (var item in items) {
        result.Append(item);
    }
    return result.ToString();
}
