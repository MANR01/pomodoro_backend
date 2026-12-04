// Keeps alias resolution enabled in the Nest CLI and its watched child processes.
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const cli = path.join(root, 'node_modules', '@nestjs', 'cli', 'bin', 'nest.js');
const register = path.join(__dirname, 'register-aliases.cjs');
const preload = `--require=${JSON.stringify(register)}`;
const options = [process.env.NODE_OPTIONS, preload].filter(Boolean).join(' ');
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env: { ...process.env, NODE_OPTIONS: options },
});
if (result.error) {
  console.error(result.error);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
