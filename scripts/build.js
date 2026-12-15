/**
 * Builds dist/AlloOps.gs by concatenating modular src/*.gs files in deterministic dependency order.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');
const OUT_FILE = path.join(DIST_DIR, 'AlloOps.gs');

const ORDER = [
  'Utils.gs',
  'Setup.gs',
  'Recurrence.gs',
  'Completion.gs',
  'Escalation.gs',
  'Dashboard.gs',
  'Tests.gs',
  'Code.gs'
];

function build() {
  if (!fs.existsSync(DIST_DIR)) {
    fs.mkdirSync(DIST_DIR, { recursive: true });
  }

  const header = [
    '/**',
    ' * ============================================================================',
    ' * AlloOps — Intelligent Recurring Task & Escalation System',
    ' * Single-File Deployable Google Apps Script Bundle',
    ' * Developed By: Priyanshu Singh (VIT Bhopal University)',
    ' * Assignment: Allo Innoware AI Operations / Founder\'s Office',
    ' * ============================================================================',
    ' * Deployment: Paste this entire file into Extensions -> Apps Script -> Code.gs,',
    ' * save, run setupAlloOps(), authorize permissions, reload the sheet, and',
    ' * use the "AlloOps" custom menu.',
    ' * ============================================================================',
    ' */',
    ''
  ].join('\n');

  const chunks = [header];
  for (const file of ORDER) {
    const filePath = path.join(SRC_DIR, file);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing source file: ${filePath}`);
    }
    const content = fs.readFileSync(filePath, 'utf8').trim();
    chunks.push(`// >>> BEGIN MODULE: ${file}\n${content}\n// <<< END MODULE: ${file}\n`);
  }

  const output = chunks.join('\n');
  fs.writeFileSync(OUT_FILE, output, 'utf8');
  console.log(`Built ${OUT_FILE} (${output.split('\n').length} lines, ${Buffer.byteLength(output, 'utf8')} bytes)`);
}

build();
