using System.Collections.Generic;
using System.Linq;

public static class MemoryArchive
{
    public static bool HasRemaining(IEnumerable<string> memories)
    {
        return memories.Where(m => m.Length > 0).Count() > 0;
    }
}
