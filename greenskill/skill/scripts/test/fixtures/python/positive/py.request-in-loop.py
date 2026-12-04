def load_pages(urls):
    return [
        requests.get(url)
        for url in urls
    ]
