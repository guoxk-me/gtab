import { readFileSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import ts from 'typescript';
// AI modified: charge the startup budget for every static dependency, excluding on-demand editors.
function initialAssets(root, html) {
  const document = readFileSync(resolve(root, html), 'utf8');
  const files = new Set();
  function include(file) {
    if (files.has(file)) return;
    files.add(file);
    if (!file.endsWith('.js')) return;
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
    for (const statement of source.statements) {
      if (
        (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
        statement.moduleSpecifier &&
        ts.isStringLiteral(statement.moduleSpecifier)
      ) {
        const path = statement.moduleSpecifier.text;
        if (path.startsWith('.')) include(resolve(dirname(file), path));
      }
    }
  }
  for (const tag of document.match(/<(?:script|link)\b[^>]*>/g) ?? []) {
    const path = tag.match(/(?:src|href)="([^"]+\.(?:js|css))"/)?.[1];
    if (path) include(resolve(root, path.replace(/^\//, '')));
  }
  if (!files.size) throw new Error('No startup assets found in ' + html);
  return Array.from(files, (file) => relative('.', file).replaceAll('\\', '/'));
}
export default [
  ['Chrome', '.output/chrome-mv3', 'newtab.html'],
  ['Firefox', '.output/firefox-mv3', 'newtab.html'],
  ['Web', 'dist-web', 'index.html'],
].map(([name, root, html]) => ({
  name: name + ' newtab entry (JS + CSS)',
  path: initialAssets(root, html),
  limit: '150 kB',
}));
