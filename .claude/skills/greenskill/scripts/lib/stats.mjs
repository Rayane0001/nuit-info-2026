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

// Two-sided normal approximation with average ranks, tie and continuity corrections.
export function mannWhitney(before, after) {
  const n = before.length;
  const m = after.length;
  if (n < 5 || m < 5) return { u: null, pValue: null };
  const observations = [...before.map((value) => ({ value, before: true })),
    ...after.map((value) => ({ value, before: false }))].sort((a, b) => a.value - b.value);
  const count = n + m;
  let ranks = 0;
  let ties = 0;
  for (let start = 0; start < count;) {
    let end = start + 1;
    while (end < count && observations[end].value === observations[start].value) end++;
    const size = end - start;
    ties += size ** 3 - size;
    const averageRank = (start + 1 + end) / 2;
    for (let i = start; i < end; i++) if (observations[i].before) ranks += averageRank;
    start = end;
  }
  const u = ranks - n * (n + 1) / 2;
  const variance = n * m / 12 * (count + 1 - ties / (count * (count - 1)));
  if (variance <= 0) return { u, pValue: 1 };
  const z = Math.max(0, Math.abs(u - n * m / 2) - 0.5) / Math.sqrt(variance);
  if (z === 0) return { u, pValue: 1 };
  // Abramowitz and Stegun 26.2.17 normal-tail approximation.
  const t = 1 / (1 + 0.2316419 * z);
  const tail = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) *
    t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return { u, pValue: 2 * tail };
}
