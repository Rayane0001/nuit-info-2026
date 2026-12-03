func size(items []string) int {
    s := 0
    for _, item := range items {
        s = s + len(item)
    }
    return s
}
