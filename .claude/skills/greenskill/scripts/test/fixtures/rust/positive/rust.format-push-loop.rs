fn report(items: Vec<String>) -> String {
    let mut output = String::new();
    for item in items {
        output.push_str(&format!("{}\n", item));
    }
    output
}
