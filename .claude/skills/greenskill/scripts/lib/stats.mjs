export function stats(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return { median: null, p25: null, p75: null, iqr: null, min: null, max: null, n };
  const quantile = (p) => {
    const index = (n - 1) * p;
    const low = Math.floor(index);
    return sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low);
  };
  const p25 = quantile(0.25);
  const p75 = quantile(0.75);
  return { median: quantile(0.5), p25, p75, iqr: p75 - p25, min: sorted[0], max: sorted[n - 1], n };
}
