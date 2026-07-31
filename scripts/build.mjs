// Empaqueta la TUI en un único ejecutable `dist/pks-tui.js` con shebang de Node.
//
// Solo se empaqueta NUESTRO código (src): las dependencias (ink, react, @pkmn…)
// se dejan como externas y se resuelven desde node_modules al ejecutar. Así el
// bundle es pequeño, la compilación es instantánea y no arrastramos los
// binarios opcionales de `ws`. El resultado corre con `node` a secas, sin tsx.
import { build } from 'esbuild';
import { chmodSync } from 'node:fs';

// Extensión .mjs: Node lo trata siempre como ESM, sin depender de un
// package.json con "type":"module" junto al binario (importa al instalar por
// AUR, donde el bundle vive suelto en /usr/lib).
const outfile = 'dist/pks-tui.mjs';

await build({
  entryPoints: ['src/index.tsx'],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  jsx: 'automatic',
  packages: 'external',
  banner: { js: '#!/usr/bin/env node' },
  logLevel: 'info',
});

// El bin de npm necesita el bit de ejecución para invocarse directamente.
chmodSync(outfile, 0o755);
