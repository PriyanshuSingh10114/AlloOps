/**
 * Executes all 30 deterministic Tests.gs cases against dist/AlloOps.gs inside the
 * Node VM GAS runtime and writes machine-readable JSON evidence to docs/test-results.json.
 */
const fs = require('fs');
const path = require('path');
const { loadAlloOpsContext } = require('../tests/gas_mock');

function exportResults() {
  const { ctx, ss } = loadAlloOpsContext();
  ctx.setupAlloOps(ss);
  ctx.seedDemoData(ss, ctx.parseIstDateTime('2026-12-19 14:30'));
  const report = ctx.runAllTests(ss);

  const payload = {
    project: 'AlloOps',
    runtime: 'Node.js ' + process.version + ' (VM GAS Mock Runtime)',
    bundle: 'dist/AlloOps.gs',
    executedAtIst: ctx.formatIstDateTimeSec(new Date()),
    summary: {
      total: report.total,
      passed: report.passed,
      failed: report.failed,
      notRun: 0
    },
    tests: report.results
  };

  const outPath = path.resolve(__dirname, '..', 'docs', 'test-results.json');
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`Exported ${report.passed}/${report.total} results to ${outPath}`);
  if (report.failed > 0) process.exit(1);
}

exportResults();
