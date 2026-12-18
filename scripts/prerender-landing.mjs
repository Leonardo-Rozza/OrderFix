// Build-time prerender of the public landing (`/`).
//
// Runs after `vite build`:
//   1. Builds src/landing/prerender.tsx in SSR mode into dist-ssr/.
//   2. Copies the untouched dist/index.html to dist/app.html (app shell for every
//      other path; vercel.json rewrites unknown paths to it).
//   3. Injects the rendered landing into the root div of dist/index.html.
//   4. Deletes dist-ssr/.
import { copyFile, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react-swc';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const ssrOut = resolve(root, 'dist-ssr');

try {
  await build({
    root,
    configFile: false,
    logLevel: 'warn',
    plugins: [react()],
    build: {
      ssr: resolve(root, 'src/landing/prerender.tsx'),
      outDir: ssrOut,
      emptyOutDir: true,
      copyPublicDir: false,
    },
  });

  const { renderLanding, injectRootMarkup } = await import(pathToFileURL(resolve(ssrOut, 'prerender.js')).href);
  const markup = renderLanding();
  if (!markup.includes('<h1')) throw new Error('prerender: the landing rendered without an <h1>');

  const indexPath = resolve(dist, 'index.html');
  const html = await readFile(indexPath, 'utf8');
  const prerendered = injectRootMarkup(html, markup);

  await copyFile(indexPath, resolve(dist, 'app.html'));
  await writeFile(indexPath, prerendered);
  console.log(`prerender: landing injected into dist/index.html (${markup.length} bytes), app shell at dist/app.html`);
} finally {
  await rm(ssrOut, { recursive: true, force: true });
}
