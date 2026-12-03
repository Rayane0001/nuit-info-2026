static async Task ReadAll(LocalCache cache, IEnumerable<string> keys) {
    foreach (var key in keys) {
        Consume(await cache.GetAsync(key));
    }
}

sealed class LocalCache {
    private readonly Dictionary<string, string> entries = new();
    public Task<string> GetAsync(string key) => Task.FromResult(entries[key]);
}
