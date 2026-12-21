// Build-time prerender of the public pages (`/`, `/funciones`, `/precios`).
//
// Runs after `vite build`:
//   1. Builds src/landing/prerender.tsx in SSR mode into dist-ssr/.
//   2. Copies the untouched dist/index.html to dist/app.html (app shell for every
//      other path; vercel.json rewrites unknown paths to it).
//   3. For each page, writes its own metadata and markup over that template.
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

  const { renderPages, injectRootMarkup, applyPageMeta } = await import(
    pathToFileURL(resolve(ssrOut, 'prerender.js')).href
  );

  const indexPath = resolve(dist, 'index.html');
  const template = await readFile(indexPath, 'utf8');
  // Everything is rendered before anything is written, so a failure leaves dist/ untouched.
  const outputs = renderPages().map(({ page, markup }) => {
    if (!markup.includes('<h1')) throw new Error(`prerender: ${page.path} rendered without an <h1>`);
    return { page, html: injectRootMarkup(applyPageMeta(template, page), markup) };
  });

  await copyFile(indexPath, resolve(dist, 'app.html'));
  for (const { page, html } of outputs) {
    await writeFile(resolve(dist, page.file), html);
    console.log(`prerender: ${page.path} written to dist/${page.file} (${html.length} bytes)`);
  }
  console.log('prerender: app shell at dist/app.html');
} finally {
  await rm(ssrOut, { recursive: true, force: true });
}
