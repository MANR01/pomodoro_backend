// Alias resolver for CommonJS output (NestJS) and ts-node migrations.
// Matches tsconfig.json and the Jest moduleNameMapper configuration.
const Module = require('node:module');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const mappings = [
  ['@database/', 'database'],
  ['@modules/', 'modules'],
  ['@app/', ''],
];

const originalResolveFilename = Module._resolveFilename;
Module._resolveFilename = function resolveAliases(request, parent, ...rest) {
  const mapping = mappings.find(([prefix]) => request.startsWith(prefix));
  if (!mapping) return originalResolveFilename.call(this, request, parent, ...rest);

  // TypeScript files run from src/ through ts-node. Built files run from dist/.
  const relativeParent = path.relative(root, parent?.filename ?? '');
  const base = relativeParent.startsWith('dist' + path.sep)
    ? path.join(root, 'dist')
    : path.join(root, 'src');
  const [prefix, folder] = mapping;
  const resolved = path.resolve(base, folder, request.slice(prefix.length));
  // Do not allow an alias to traverse out of its allowed directory.
  const aliasBase = path.resolve(base, folder);
  if (resolved !== aliasBase && !resolved.startsWith(aliasBase + path.sep)) {
    throw new Error(`Invalid alias path: ${request}`);
  }
  return originalResolveFilename.call(this, resolved, parent, ...rest);
};
