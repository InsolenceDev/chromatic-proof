import { cp, mkdir } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
for (const entry of ['index.html', 'icon.svg', 'src', 'fonts', 'LICENSE', 'licenses']) {
  await cp(entry, 'dist/' + entry, { recursive: true });
}
console.log('Built Chromatic Proof in dist/');
