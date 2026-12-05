// Lets the test scripts import the app's TypeScript as Vite does: relative imports without the .ts extension, and
// JSON modules with named exports (src/config.ts reads the version from package.json).
// Used as `node --import ./scripts/ts-hooks.mjs scripts/test-….mjs`.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// Keys that cannot be exported under their own name.
const RESERVED = new Set(['private', 'public', 'package', 'interface', 'default', 'import', 'export', 'static', 'protected', 'implements', 'let', 'yield']);

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (e) {
      if (e?.code !== 'ERR_MODULE_NOT_FOUND' || !specifier.startsWith('.') || /\.[cm]?[jt]s$/.test(specifier)) throw e;
      return next(`${specifier}.ts`, context);
    }
  },
  load(url, context, next) {
    if (!url.endsWith('.json')) return next(url, context);
    // Vite gives a JSON file named exports for its top-level keys; Node only a default one.
    const data = JSON.parse(readFileSync(fileURLToPath(url), 'utf8'));
    const named = Object.keys(data)
      .filter((k) => /^[A-Za-z_$][\w$]*$/.test(k) && !RESERVED.has(k))
      .map((k) => `export const ${k} = data[${JSON.stringify(k)}];`);
    const source = [`const data = ${JSON.stringify(data)};`, 'export default data;', ...named].join('\n');
    return { format: 'module', source, shortCircuit: true };
  },
});
