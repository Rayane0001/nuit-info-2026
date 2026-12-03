using System.Collections.Generic;

public static class PlaqueFormatter
{
    public static string JoinYears(IEnumerable<string> years)
    {
        string line = "";
        foreach (var year in years)
        {
            line += year + " - ";
        }
        return line;
    }
}
