import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const defaults = JSON.parse(readFileSync(new URL('../energy-factors.json', import.meta.url), 'utf8'));
export const formulas = {
  energy: 'util = clamp(cpuMs / wallMs, 0, 1); power_W = min + util × (max − min); E_kWh = power_W × wallSeconds / 3.6e6',
  emissions: 'emissions_g = E_kWh × gridIntensity'
};
const isFactor = (value) => Number.isFinite(value) && value >= 0;

export function estimateEnergy(cpuMs, wallMs, overrides = {}, region = 'fr') {
  if (!Object.hasOwn(defaults.gridIntensity, region)) throw Error(`Unknown energy region: ${region}`);
  for (const [key, value] of Object.entries(overrides)) {
    if (!isFactor(value)) throw Error(`Invalid factor: ${key}`);
  }
  const supplied = (value, unit, note) => ({ value, unit, note, source: null, retrievedAt: null, userSupplied: true });
  const watts = overrides.wattsPerCore === undefined ? defaults.wattsPerVcpu
    : supplied({ min: overrides.wattsPerCore, max: overrides.wattsPerCore }, 'W/vCPU', 'Fixed user-supplied power.');
  const intensity = overrides.gCO2ePerKWh === undefined ? defaults.gridIntensity[region]
    : supplied(overrides.gCO2ePerKWh, 'gCO2e/kWh', 'User-supplied grid intensity.');
  const { min, max } = watts.value ?? {};
  const usable = (factor) => factor.userSupplied || Boolean(factor.source);
  const energySourced = usable(watts) && isFactor(min) && isFactor(max) && max >= min;
  const emissionsSourced = energySourced && usable(intensity) && isFactor(intensity.value);
  const utilization = isFactor(cpuMs) && wallMs > 0 ? Math.min(cpuMs / wallMs, 1) : null;
  const power = watts.userSupplied ? min : utilization === null ? null : min + utilization * (max - min);
  const kWh = power !== null && isFactor(wallMs) ? power * wallMs / 3.6e9 : null;
  function entry(category, value, sourced, userSupplied, unit) {
    if (!sourced) return { category: 'unavailable', status: 'unavailable: unsourced factor', value: null, unit };
    if (value === null) return { category: 'unavailable', status: 'unavailable: CPU or wall time unavailable', value, unit };
    return { category, status: userSupplied ? 'estimate (user-supplied factors)' : 'estimate (sourced factors)', value, unit };
  }
  const energy = entry('estimated energy', kWh, energySourced, watts.userSupplied, 'kWh');
  const emissions = entry('estimated emissions', kWh === null ? null : kWh * intensity.value,
    emissionsSourced, watts.userSupplied || intensity.userSupplied, intensity.unit.replace('/kWh', ''));
  const scaled = (item) => ({ ...item, value: item.value === null ? null : item.value * 1e6,
    status: item.value === null ? item.status : `${item.status}; scaled to 1,000,000 runs` });
  return { region, factors: { wattsPerVcpu: watts, gridIntensity: intensity }, formulas,
    kWh: energy, emissionsG: emissions, co2eG: emissions.unit === 'gCO2e' ? emissions : undefined,
    per1MRuns: { kWh: scaled(energy), emissionsG: scaled(emissions) } };
}

export function readRapl(root = '/sys/class/powercap') {
  try {
    const packages = readdirSync(root).filter((name) => /^intel-rapl:\d+$/.test(name)).sort();
    if (!packages.length) throw Error('No package counters');
    return packages.map((name) => {
      const read = (file) => Number(readFileSync(join(root, name, file), 'utf8').trim());
      const energy = read('energy_uj');
      const range = read('max_energy_range_uj');
      if (!(range > 0 && energy >= 0 && energy < range)) throw Error('Invalid RAPL counter');
      return { name, energy, range };
    });
  } catch {
    return null;
  }
}

export function raplDelta(before, after) {
  if (!before?.length || before.length !== after?.length ||
      before.some(({ name, range }, i) => name !== after[i].name || range !== after[i].range)) {
    return { category: 'unavailable', status: 'unavailable: RAPL package counters inaccessible', value: null };
  }
  const microjoules = before.reduce((total, { energy, range }, i) =>
    total + (after[i].energy - energy + range) % range, 0);
  return { category: 'measured energy', status: 'measured (RAPL package, whole machine)',
    value: microjoules / 1e6, unit: 'J' };
}
