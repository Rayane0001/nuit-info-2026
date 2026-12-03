import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const defaults = JSON.parse(readFileSync(new URL('../energy-factors.json', import.meta.url), 'utf8'));
export const formulas = {
  energy: 'E_kWh = cpuSeconds × wattsPerCore / 3.6e6',
  emissions: 'CO2e_g = E_kWh × gCO2ePerKWh'
};
const isFactor = (value) => Number.isFinite(value) && value >= 0;

export function estimateEnergy(cpuSeconds, overrides = {}) {
  const factors = Object.fromEntries(Object.entries(defaults).map(([key, factor]) => {
    const override = overrides[key];
    if (override !== undefined && !isFactor(override)) throw Error(`Invalid factor: ${key}`);
    return [key, override === undefined ? factor : {
      ...factor, value: override, source: null, retrievedAt: null, userSupplied: true
    }];
  }));
  const usable = (factor) => isFactor(factor.value) && (factor.userSupplied || factor.source);
  function entry(category, value, sourced, userSupplied) {
    if (!sourced) return { category: 'unavailable', status: 'unavailable: unsourced factor', value: null };
    if (value === null) return { category: 'unavailable', status: 'unavailable: CPU time unavailable', value };
    return { category, status: userSupplied ? 'estimate (user-supplied factors)' : 'estimate (sourced factors)', value };
  }
  const watts = factors.wattsPerCore;
  const intensity = factors.gCO2ePerKWh;
  const kWh = Number.isFinite(cpuSeconds) ? cpuSeconds * watts.value / 3.6e6 : null;
  return {
    factors, formulas,
    kWh: entry('estimated energy', kWh, usable(watts), watts.userSupplied),
    co2eG: entry('estimated emissions', kWh === null ? null : kWh * intensity.value,
      usable(watts) && usable(intensity), watts.userSupplied || intensity.userSupplied)
  };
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
