async Task Load(IEnumerable<Uri> urls) {
    foreach (var url in urls) {
        using var http = new HttpClient();
        await http.GetAsync(url);
    }
}
