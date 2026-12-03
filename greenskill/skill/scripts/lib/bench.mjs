import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { cpus, release, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serialize } from 'node:v8';
import { mannWhitney, stats } from './stats.mjs';
import { estimateEnergy, raplDelta, readRapl } from './energy.mjs';

const metricNames = ['wallMs', 'cpuMs', 'maxRssKb'];
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const runner = fileURLToPath(import.meta.url);
const python = `
import json, resource, subprocess, sys
result = subprocess.run(sys.argv[2:], pass_fds=(3,))
usage = resource.getrusage(resource.RUSAGE_CHILDREN)
with open(sys.argv[1], 'w') as metrics:
    json.dump([(usage.ru_utime + usage.ru_stime) * 1000,
               usage.ru_maxrss / (1024 if sys.platform == 'darwin' else 1)], metrics)
sys.exit(result.returncode if result.returncode >= 0 else 128 - result.returncode)
`;

// GNU time prints user and system seconds with 2 decimals: add integer 10 ms ticks, so a
// two-tick difference is exactly 20 ms (float seconds gave 90 - 69.99999999999999).
export function parseGnuTime(data) {
  const [user, system, rss] = data.trim().split(/\s+/);
  const ticks = (seconds) => Math.round(Number(seconds) * 100);
  return [(ticks(user) + ticks(system)) * 10, Number(rss)];
}

function commandSampler() {
  const probe = (cmd, argv) => spawnSync(cmd, argv, { timeout: 2000, stdio: 'pipe' });
  if (process.platform === 'linux' &&
      /GNU|^time \(GNU Time\)/i.test(probe('/usr/bin/time', ['--version']).stdout?.toString() ?? '')) {
    return {
      name: 'GNU time',
      cpuResolutionMs: 10, // user and system are separate 10 ms counters
      wrap: (argv, file) => ['/usr/bin/time', '-q', '-f', '%U %S %M', '-o', file, '--', ...argv],
      read: parseGnuTime
    };
  }
  if (probe('python3', ['-c', 'import resource']).status === 0) {
    return {
      name: 'Python resource.getrusage',
      wrap: (argv, file) => ['python3', '-c', python, file, ...argv],
      read: JSON.parse
    };
  }
  return { name: null };
}

function execute(argv, cwd, timeoutMs) {
  return new Promise((complete, fail) => {
    const group = process.platform !== 'win32';
    const start = performance.now();
    const child = spawn(argv[0], argv.slice(1), {
      cwd, env: { ...process.env, LC_ALL: 'C' }, detached: group, stdio: ['ignore', 'pipe', 'pipe', 'pipe']
    });
    let expired = false;
    const timer = setTimeout(() => {
      expired = true;
      if (!child.pid) return;
      if (!group) child.kill('SIGKILL');
      else {
        try { process.kill(-child.pid, 'SIGKILL'); }
        catch (error) { if (error.code !== 'ESRCH') child.kill('SIGKILL'); }
      }
      for (const stream of child.stdio) stream?.destroy();
      fail(Error(`Timed out after ${timeoutMs} ms: ${argv[0]}`));
    }, timeoutMs);
    const output = createHash('sha256');
    let stderr = '';
    let payload = '';
    let wallMs;
    child.once('exit', () => { wallMs = performance.now() - start; });
    child.stdout.on('data', (chunk) => output.update(chunk));
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr = (stderr + chunk).slice(-4096); });
    child.stdio[3].setEncoding('utf8').on('data', (chunk) => { payload += chunk; });
    child.once('error', (error) => { clearTimeout(timer); fail(error); });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      if (expired) return;
      if (code !== 0) return fail(Error(`Command failed (${signal ?? code}): ${argv[0]}\n${stderr}`));
      complete({ outputHash: output.digest('hex'), wallMs, payload });
    });
  });
}

function integer(value, name, min, max = 2147483647) {
  const number = Number(value);
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(number) || number < min || number > max) {
    throw Error(`Invalid ${name}: ${value}`);
  }
  return number;
}

function argvArray(value) {
  if (!Array.isArray(value) || !value[0] || value.some((arg) => typeof arg !== 'string' || arg.includes('\0'))) {
    throw Error('Commands must be nonempty JSON arrays of strings');
  }
  return value;
}

function configuration(options) {
  const manifestPath = options.manifest && resolve(options.manifest);
  const manifest = manifestPath ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
  const moduleMode = options.before !== undefined || options.after !== undefined;
  const commandMode = options['cmd-before'] !== undefined || options['cmd-after'] !== undefined;
  if (Number(moduleMode) + Number(commandMode) + Number(Boolean(manifestPath)) !== 1) {
    throw Error('Specify exactly one benchmark mode: --before/--after, --cmd-before/--cmd-after or --manifest');
  }
  const cwd = resolve(options.cwd ?? (manifestPath ? dirname(manifestPath) : process.cwd()));
  const input = JSON.parse(options.input ?? 'null');
  const moduleCommand = (path) => {
    if (!path) throw Error('Both --before and --after are required');
    return [process.execPath, runner, '--sample', resolve(cwd, path), ...(options.input === undefined ? [] : [JSON.stringify(input)])];
  };
  const args = (side) => {
    if (moduleMode) return moduleCommand(options[side]);
    if (manifestPath) return argvArray(manifest[side]?.cmd);
    return argvArray(JSON.parse(options[`cmd-${side}`] ?? 'null'));
  };
  return {
    manifest, moduleMode, commands: { cwd, before: args('before'), after: args('after'),
      build: (manifest.build ?? []).map(argvArray) },
    runs: integer(options.runs ?? manifest.runs ?? 15, 'runs', 1),
    warmup: integer(options.warmup ?? manifest.warmup ?? 3, 'warmup', 0),
    timeoutMs: integer(options['timeout-ms'] ?? manifest.timeoutMs ?? 30000, 'timeout', 1)
  };
}

// minDelta: per-metric absolute median difference a quantized counter must exceed to count as a change.
export function compare(samples, requestedPrimary = 'cpuMs', tolerancePct = 5, minEffectPct = 3, minDelta = {}) {
  const sides = ['before', 'after'];
  const metrics = Object.fromEntries(sides.map((side) => [side, Object.fromEntries(
    metricNames.map((name) => [name, stats(samples[side].map((sample) => sample[name]))])
  )]));
  const outputHash = Object.fromEntries(sides.map((side) => {
    const hashes = [...new Set(samples[side].map((sample) => sample.outputHash))];
    return [side, hashes.length === 1 ? hashes[0] : null];
  }));
  const equivalent = outputHash.before !== null && outputHash.before === outputHash.after;
  const gainPct = {};
  const perMetric = {};
  const significance = {
    method: 'Mann–Whitney U (two-sided normal approximation, tie and continuity corrections) and IQR non-overlap',
    rule: 'At least five observations per side, p < 0.05, strictly separated IQRs, minimum median effect relative to before, and a median difference above the counter resolution (minDelta).',
    alpha: 0.05, minimumSamples: 5, minEffectPct, minDelta, metrics: perMetric, tests: {}
  };
  for (const name of metricNames) {
    const before = metrics.before[name];
    const after = metrics.after[name];
    gainPct[name] = before.median > 0 && after.n ? 100 * (before.median - after.median) / before.median : null;
    const [beforeValues, afterValues] = sides.map((side) =>
      samples[side].map((sample) => sample[name]).filter(Number.isFinite));
    const { u, pValue } = mannWhitney(beforeValues, afterValues);
    significance.tests[name] = { u, pValue };
    const effect = gainPct[name] === null ? (after.median > before.median ? Infinity : 0) : Math.abs(gainPct[name]);
    const resolved = minDelta[name] === undefined || Math.abs(before.median - after.median) > minDelta[name];
    const significant = pValue !== null && pValue < significance.alpha && effect >= minEffectPct;
    const lower = after.p75 < before.p25;
    const higher = before.p75 < after.p25;
    perMetric[name] = !before.n || !after.n ? 'unavailable'
      : significant && (lower || higher) && !resolved ? 'within-resolution' // disclosed, never a gain or trade-off
      : significant && lower ? 'improved'
      : significant && higher ? 'regressed' : 'unchanged';
  }
  const primary = requestedPrimary === 'cpuMs' && perMetric.cpuMs === 'unavailable' ? 'wallMs' : requestedPrimary;
  const tradeOffs = [];
  if (equivalent && perMetric[primary] === 'improved') {
    for (const metric of metricNames) {
      if (metric === primary || perMetric[metric] !== 'regressed') continue;
      const deltaPct = gainPct[metric] === null ? null : -gainPct[metric];
      if (deltaPct !== null && deltaPct <= tolerancePct) continue;
      tradeOffs.push({ metric, deltaPct,
        deltaAbs: metrics.after[metric].median - metrics.before[metric].median,
        unit: metric === 'maxRssKb' ? 'KiB' : 'ms' });
    }
  }
  const insufficient = sides.some((side) => samples[side].length < significance.minimumSamples ||
    (metrics[side][primary].n > 0 && metrics[side][primary].n < significance.minimumSamples));
  const verdict = !equivalent ? 'not-equivalent' : insufficient ? 'insufficient-samples'
    : perMetric[primary] === 'regressed' ? 'regressed'
    : perMetric[primary] !== 'improved' ? 'no-gain' : tradeOffs.length ? 'trade-off' : 'improved';
  return { metrics, outputHash, equivalent, gainPct, significance, perMetric, primary, requestedPrimary,
    tolerancePct, tradeOffs, verdict };
}

export async function benchmark(options) {
  const { manifest, moduleMode, commands, runs, warmup, timeoutMs } = configuration(options);
  const factors = Object.fromEntries([['watts-per-core', 'wattsPerCore'], ['gco2-per-kwh', 'gCO2ePerKWh']]
    .filter(([flag]) => options[flag] !== undefined)
    .map(([flag, key]) => [key, String(options[flag]).trim() ? Number(options[flag]) : NaN]));
  const requestedPrimary = options.primary ?? 'cpuMs';
  const tolerance = options.tolerance ?? 5;
  const tolerancePct = String(tolerance).trim() ? Number(tolerance) : NaN;
  if (!metricNames.includes(requestedPrimary)) throw Error(`Invalid primary metric: ${requestedPrimary}`);
  if (!Number.isFinite(tolerancePct) || tolerancePct < 0) throw Error(`Invalid tolerance: ${tolerance}`);
  const minEffect = options['min-effect'] ?? 3;
  const minEffectPct = String(minEffect).trim() ? Number(minEffect) : NaN;
  if (!Number.isFinite(minEffectPct) || minEffectPct < 0) throw Error(`Invalid minimum effect: ${minEffect}`);
  const region = options.region ?? 'fr';
  estimateEnergy(null, null, factors, region);
  const processor = cpus();
  const env = { node: process.version, os: `${process.platform} ${release()}`, arch: process.arch,
    cpuModel: processor[0]?.model ?? null, cpus: processor.length, date: new Date().toISOString() };
  const sampler = commandSampler();
  const source = sampler.read ? 'os' : moduleMode ? 'self-reported' : 'unavailable';
  const temp = mkdtempSync(join(tmpdir(), 'greenskill-bench-'));
  const telemetry = join(temp, 'usage');
  const samples = { before: [], after: [] };
  try {
    for (const command of commands.build) await execute(command, commands.cwd, timeoutMs);
    for (let i = 0; i < warmup + runs; i++) {
      for (const side of i % 2 ? ['after', 'before'] : ['before', 'after']) {
        const counter = options.rapl ? readRapl() : null;
        const argv = commands[side];
        const measured = await execute(sampler.wrap ? sampler.wrap(argv, telemetry) : argv, commands.cwd, timeoutMs);
        const rapl = raplDelta(counter, options.rapl ? readRapl() : null);
        const output = moduleMode ? JSON.parse(measured.payload) : measured;
        if (!/^[a-f0-9]{64}$/.test(output.outputHash ?? '')) throw Error('Invalid benchmark output hash');
        const [cpuMs, maxRssKb] = sampler.read ? sampler.read(readFileSync(telemetry, 'utf8'))
          : moduleMode ? [output.cpuMs, output.maxRssKb] : [null, null];
        const wallMs = measured.wallMs;
        const finite = (value) => Number.isFinite(value) && value >= 0;
        if (!finite(wallMs) || (source !== 'unavailable' && ![cpuMs, maxRssKb].every(finite))) {
          throw Error('Invalid benchmark resource telemetry');
        }
        const sample = { outputHash: output.outputHash, wallMs, cpuMs, maxRssKb };
        if (i >= warmup) samples[side].push({ ...sample, rapl });
      }
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  // One tick on each of user and system CPU is rounding, not a change: identical code showed 30 → 20 ms.
  const result = compare(samples, requestedPrimary, tolerancePct, minEffectPct,
    sampler.cpuResolutionMs ? { cpuMs: 2 * sampler.cpuResolutionMs } : {});
  const energy = Object.fromEntries(['before', 'after'].map((side) => {
    const readings = samples[side].map((sample) => sample.rapl);
    const rapl = readings.every(({ value }) => value !== null)
      ? { ...readings[0], value: stats(readings.map(({ value }) => value)).median }
      : options.rapl ? raplDelta(null, null)
      : { category: 'unavailable', status: 'unavailable: RAPL not requested', value: null };
    return [side, { ...estimateEnergy(result.metrics[side].cpuMs.median, result.metrics[side].wallMs.median, factors, region), rapl }];
  }));
  return { schema: 'greenskill.bench/1', name: manifest.name ?? null, lang: manifest.lang ?? (moduleMode ? 'javascript' : null),
    rule: manifest.rule ?? null, env, commands, runs, warmup, timeoutMs, ...result,
    resourceCategory: 'measured resource', sampler: sampler.name ?? (moduleMode ? 'Node process.resourceUsage' : null), source, mode: moduleMode ? 'module' : 'command',
    scope: 'Wall time covers parent spawn to exit, including startup and sampler overhead. ' +
      (source === 'self-reported' ? 'The module runner reports CPU and peak RSS after result serialization.'
        : source === 'os' ? 'CPU and peak RSS cover the child process lifetime.' : 'CPU and peak RSS are unavailable.'),
    unavailable: source !== 'unavailable' ? {} : { cpuMs: 'GNU time and Python resource unavailable', maxRssKb: 'GNU time and Python resource unavailable' },
    energy };
}

export const benchExitCode = (verdict) => ({ improved: 0, 'no-gain': 2, regressed: 2, 'not-equivalent': 3, 'trade-off': 4, 'insufficient-samples': 2 })[verdict];

if (process.argv[1] && resolve(process.argv[1]) === runner && process.argv[2] === '--sample') {
  const { default: run } = await import(pathToFileURL(process.argv[3]));
  const args = process.argv[4] === undefined ? [] : [JSON.parse(process.argv[4])];
  const result = await run(...args);
  let serialized;
  try { serialized = serialize(result); }
  catch (error) { throw Error(`Benchmark result is not V8-serializable: ${error.message}`); }
  const { user, system } = process.cpuUsage();
  const sample = { outputHash: hash(serialized), cpuMs: (user + system) / 1000,
    maxRssKb: process.resourceUsage().maxRSS };
  const { writeSync } = await import('node:fs');
  try { writeSync(3, JSON.stringify(sample)); }
  catch (error) {
    if (error.code !== 'EBADF' && error.code !== 'EINVAL') throw error;
    console.log(JSON.stringify(sample));
  }
}
