import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { compile } from 'sass';

const dependencies = new URL('../node_modules/', import.meta.url);
const output = new URL('../chponskiy/static/built/', import.meta.url);
const stylesheet = fileURLToPath(new URL('style.scss', import.meta.url));

const { css } = compile(stylesheet, {
    loadPaths: [fileURLToPath(dependencies)],
    style: 'compressed',
    quietDeps: true,
    // Bootstrap 5 exposes its Sass customization through @import.
    silenceDeprecations: ['import'],
});

await mkdir(output, { recursive: true });
await Promise.all([
    writeFile(new URL('style.css', output), css),
    copyFile(new URL('bootstrap/dist/js/bootstrap.bundle.min.js', dependencies), new URL('bootstrap.bundle.min.js', output)),
    copyFile(new URL('bootstrap/dist/js/bootstrap.bundle.min.js.map', dependencies), new URL('bootstrap.bundle.min.js.map', output)),
    copyFile(new URL('bootstrap/LICENSE', dependencies), new URL('bootstrap-LICENSE.txt', output)),
    copyFile(new URL('pixi.js/dist/pixi.min.js', dependencies), new URL('pixi.min.js', output)),
    copyFile(new URL('pixi.js/dist/pixi.min.js.map', dependencies), new URL('pixi.min.js.map', output)),
    copyFile(new URL('pixi.js/LICENSE', dependencies), new URL('pixi-LICENSE.txt', output)),
]);
