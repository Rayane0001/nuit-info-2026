import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { benchmark, benchExitCode } from './bench.mjs';
import { begin, transaction } from './tx.mjs';
import { writeReport } from './report.mjs';

const string = { type: 'string' };
const boolean = { type: 'boolean' };
const strings = (...keys) => Object.fromEntries(keys.map((key) => [key, string]));
const parse = (args, options, allowPositionals = false) =>
  parseArgs({ args, options: { ...options, json: boolean }, allowPositionals });

function print(value, json, human) {
  console.log(json ? JSON.stringify(value, null, 2) : human);
}

function safe(handler) {
  return async (argv) => {
    try { return await handler(argv); }
    catch (error) {
      console.error(error.message);
      return 1;
    }
  };
}

export const commands = {
  bench: safe(async (argv) => {
    const { values } = parse(argv, {
      ...strings('before', 'after', 'cmd-before', 'cmd-after', 'manifest', 'runs', 'warmup',
        'input', 'cwd', 'timeout-ms', 'watts-per-core', 'gco2-per-kwh', 'out'),
      rapl: boolean
    });
    const data = await benchmark(values);
    data.commands.reproduce = [process.execPath, process.argv[1] ?? 'gs.mjs', 'bench', ...argv];
    data.commands.invokedFrom = process.cwd();
    if (values.out) writeFileSync(values.out, JSON.stringify(data, null, 2) + '\n');
    const summary = Object.entries(data.metrics.before).map(([name, metric]) =>
      `${name}: ${metric.median ?? 'unavailable'} → ${data.metrics.after[name].median ?? 'unavailable'}`);
    print(data, values.json, [data.verdict, ...summary].join('\n'));
    return benchExitCode(data.verdict);
  }),
  tx: safe(async (argv) => {
    const { values, positionals: [action, ...args] } = parse(argv, strings('root', 'label', 'out'), true);
    if (!['begin', 'status', 'diff', 'rollback', 'commit'].includes(action) || (action !== 'begin' && args.length !== 1) ||
        (action !== 'begin' && values.label !== undefined) || (action !== 'diff' && values.out !== undefined)) {
      throw Error('Usage: gs tx begin <files...> | status|diff|rollback|commit <id>');
    }
    const result = action === 'begin' ? begin(args, values) : transaction(action, args[0], values);
    if (action === 'diff') {
      if (values.out) writeFileSync(values.out, result);
      if (values.json) print({ id: args[0], patch: result, out: values.out }, true);
      else if (values.out) console.log(values.out);
      else process.stdout.write(result);
    } else {
      const status = action === 'status' ? result.files.map((file) => `${file.status}\t${file.path}`).join('\n')
        : [result.id, result.state, result.patch].filter(Boolean).join(' ');
      print(result, values.json, status);
    }
    return 0;
  }),
  report: safe(async (argv) => {
    const { values } = parse(argv, { ...strings('scan', 'format', 'lang', 'out'), bench: { ...string, multiple: true } });
    const result = writeReport({ ...values, invocation: { cwd: process.cwd(),
      argv: [process.execPath, process.argv[1] ?? 'gs.mjs', 'report', ...argv] } });
    print(result, values.json, result.out);
    return 0;
  })
};
