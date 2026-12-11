import { copyFile, cp, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile } from 'sass';

const dependencies = new URL('../node_modules/', import.meta.url);
const output = new URL('../dist/', import.meta.url);
const vendor = new URL('vendor/', output);
const stylesheet = fileURLToPath(new URL('style.scss', import.meta.url));

const { css } = compile(stylesheet, {
    loadPaths: [fileURLToPath(dependencies)],
    style: 'compressed',
    quietDeps: true,
    // Bootstrap 5 exposes its Sass customization through @import.
    silenceDeprecations: ['import'],
});

await mkdir(vendor, { recursive: true });
await Promise.all([
    copyFile(new URL('index.html', import.meta.url), new URL('index.html', output)),
    cp(new URL('js/', import.meta.url), new URL('js/', output), { recursive: true }),
    cp(new URL('assets/', import.meta.url), new URL('assets/', output), { recursive: true }),
    writeFile(new URL('style.css', output), css),
    copyFile(new URL('bootstrap/LICENSE', dependencies), new URL('bootstrap-LICENSE.txt', vendor)),
    copyFile(new URL('bootstrap/dist/js/bootstrap.bundle.min.js', dependencies), new URL('bootstrap.bundle.min.js', vendor)),
    copyFile(new URL('bootstrap/dist/js/bootstrap.bundle.min.js.map', dependencies), new URL('bootstrap.bundle.min.js.map', vendor)),
    copyFile(new URL('pixi.js/dist/pixi.min.js', dependencies), new URL('pixi.min.js', vendor)),
    copyFile(new URL('pixi.js/dist/pixi.min.js.map', dependencies), new URL('pixi.min.js.map', vendor)),
    copyFile(new URL('pixi.js/LICENSE', dependencies), new URL('pixi-LICENSE.txt', vendor)),
]);
