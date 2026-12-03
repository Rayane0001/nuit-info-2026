void Collect(IEnumerable<int> items, IQueryable<int> query) {
    foreach (var item in items) {
        Use(item, query.ToList());
    }
}
