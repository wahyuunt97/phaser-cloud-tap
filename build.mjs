import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await build({
  entryPoints: { game: 'game/main.ts', display: 'display/main.ts' },
  outdir: 'dist',
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  loader: { '.woff2': 'file', '.woff': 'file' },
});
await cp('game/index.html', 'dist/index.html');
await cp('display/index.html', 'dist/display.html');
