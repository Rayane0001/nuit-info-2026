// Anti-pattern: string += in a loop (allocates a new string each iteration).
using System.Globalization;

const int parts = 70_000;
string result = "";
for (int i = 0; i < parts; i++)
{
    result += (i % 10).ToString(CultureInfo.InvariantCulture);
}

long checksum = 0;
for (int i = 0; i < result.Length; i++)
{
    checksum += result[i];
}

Console.WriteLine(result.Length.ToString(CultureInfo.InvariantCulture));
Console.WriteLine(checksum.ToString(CultureInfo.InvariantCulture));
