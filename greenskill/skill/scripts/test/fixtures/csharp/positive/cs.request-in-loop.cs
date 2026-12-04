void Load(AppDbContext db, IEnumerable<int> ids) {
    foreach (var id in ids) {
        Use(db.Items.FirstOrDefault(item => item.Id == id));
    }
}
