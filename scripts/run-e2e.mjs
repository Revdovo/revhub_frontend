import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { generate } from 'multiple-cucumber-html-reporter';

const root = process.cwd();
const reportsDir = resolve(root, 'reports');
const jsonReport = resolve(reportsDir, 'cucumber-report.json');
const htmlDir = resolve(reportsDir, 'cucumber-report');

mkdirSync(reportsDir, { recursive: true });
if (existsSync(htmlDir)) rmSync(htmlDir, { recursive: true, force: true });

async function waitForServer(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // server starting
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Vite server did not become ready at ${url}`);
}

const isWin = process.platform === 'win32';
const vite = spawn(
  isWin ? 'npx.cmd' : 'npx',
  ['vite', '--port=4173', '--host=127.0.0.1', '--strictPort'],
  { cwd: root, stdio: 'pipe', shell: isWin },
);

let exitCode = 1;
try {
  await waitForServer('http://127.0.0.1:4173');
  exitCode = await new Promise((resolveCode) => {
    const child = spawn(
      isWin ? 'npx.cmd' : 'npx',
      ['cucumber-js', '--config', 'cucumber.cjs'],
      {
        cwd: root,
        stdio: 'inherit',
        shell: isWin,
        env: { ...process.env, E2E_BASE_URL: 'http://127.0.0.1:4173' },
      },
    );
    child.on('close', (code) => resolveCode(code ?? 1));
  });
} finally {
  vite.kill('SIGTERM');
  if (isWin && vite.pid) {
    spawn('taskkill', ['/pid', String(vite.pid), '/f', '/t'], { stdio: 'ignore' });
  }
}

if (existsSync(jsonReport)) {
  generate({
    jsonDir: reportsDir,
    reportPath: htmlDir,
    reportName: 'RevHub E2E BDD Test Report (Cucumber + Playwright)',
    pageTitle: 'RevHub E2E BDD Report',
    displayDuration: true,
    metadata: {
      browser: { name: 'chrome', version: 'Chromium (Playwright)' },
      device: 'Local Desktop',
      platform: { name: 'windows', version: '11' },
    },
    customData: {
      title: 'Execution Summary',
      data: [
        { label: 'Project', value: 'RevHub Motorbike Marketplace' },
        { label: 'Toolchain', value: 'Cucumber.js + Playwright' },
        { label: 'Scope', value: '5 Features / 25 Scenarios (UC-01..UC-06)' },
      ],
    },
  });
}

process.exit(exitCode);
