import { benchmark, benchExitCode } from './lib/bench.mjs';

try {
  const [before, after, runs = '30', ...extra] = process.argv.slice(2);
  if (!before || !after || extra.length) throw Error('Usage: node measure.mjs <before.mjs> <after.mjs> [runs]');
  const result = await benchmark({ before, after, runs });
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = benchExitCode(result.verdict);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
