func release(files []*os.File) {
    for _, file := range files {
        defer file.Close()
        process(file)
    }
}
