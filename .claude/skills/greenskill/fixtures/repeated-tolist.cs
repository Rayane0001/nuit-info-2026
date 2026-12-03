using System.Collections.Generic;
using System.Linq;

public static class CartelCatalog
{
    public static List<string> NormalizeTitles(IEnumerable<string> rawTitles)
    {
        var nonEmpty = rawTitles.Where(t => t.Length > 2).ToList();
        return nonEmpty.Select(t => t.Trim()).ToList();
    }
}
