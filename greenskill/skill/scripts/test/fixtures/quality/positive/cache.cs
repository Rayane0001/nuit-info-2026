static async Task SendAll(HttpClient http, IEnumerable<Uri> urls) {
    foreach (var url in urls) {
        using var response = await http.GetAsync(url);
        Consume(response);
    }
}
