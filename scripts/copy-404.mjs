// GitHub Pages cannot rewrite unknown paths to index.html.
// Serving a copy as 404.html lets the SPA router handle deep links.
import { copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
await copyFile(`${root}dist/index.html`, `${root}dist/404.html`);
