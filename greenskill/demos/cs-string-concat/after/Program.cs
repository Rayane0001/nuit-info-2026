// Fix: StringBuilder accumulates without reallocating a new string each step.
using System.Globalization;
using System.Text;

const int parts = 70_000;
var sb = new StringBuilder(parts);
for (int i = 0; i < parts; i++)
{
    sb.Append((i % 10).ToString(CultureInfo.InvariantCulture));
}

string result = sb.ToString();
long checksum = 0;
for (int i = 0; i < result.Length; i++)
{
    checksum += result[i];
}

Console.WriteLine(result.Length.ToString(CultureInfo.InvariantCulture));
Console.WriteLine(checksum.ToString(CultureInfo.InvariantCulture));
