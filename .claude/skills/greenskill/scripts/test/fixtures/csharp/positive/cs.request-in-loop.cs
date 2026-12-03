items.ForEach(async item => { await http.GetAsync(item); });
