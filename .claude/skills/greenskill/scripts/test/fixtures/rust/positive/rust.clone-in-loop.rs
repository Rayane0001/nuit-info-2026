fn inspect(items: Vec<String>) {
    for item in items {
        use_item(item.clone());
    }
}
