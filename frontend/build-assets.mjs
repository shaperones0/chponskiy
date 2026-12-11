import { copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';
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

const csv = await readFile(new URL('../glossary_init.csv', import.meta.url), 'utf8');
const entries = parse(csv, { bom: true, columns: true, delimiter: ';', skip_empty_lines: true, trim: true });
const ids = new Set();
const glossary = entries.map((entry, index) => {
    const word = {
        id: entry.phrase_english?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        level: Number(entry.level),
        english: entry.phrase_english,
        japanese: entry.phrase_japanese,
        kana: entry.phrase_kana,
        chinese: entry.phrase_chinese,
        pinyin: entry.phrase_pinyin,
    };
    if (!Number.isInteger(word.level) || word.level < 1 || Object.values(word).some(value => !value) || ids.has(word.id)) {
        throw new Error(`Invalid or duplicate vocabulary entry on CSV row ${index + 2}`);
    }
    ids.add(word.id);
    return word;
});

await mkdir(vendor, { recursive: true });
await Promise.all([
    copyFile(new URL('index.html', import.meta.url), new URL('index.html', output)),
    cp(new URL('js/', import.meta.url), new URL('js/', output), { recursive: true }),
    cp(new URL('assets/', import.meta.url), new URL('assets/', output), { recursive: true }),
    writeFile(new URL('style.css', output), css),
    writeFile(new URL('glossary.json', output), JSON.stringify(glossary)),
    copyFile(new URL('bootstrap/LICENSE', dependencies), new URL('bootstrap-LICENSE.txt', vendor)),
    copyFile(new URL('pixi.js/dist/pixi.min.js', dependencies), new URL('pixi.min.js', vendor)),
    copyFile(new URL('pixi.js/dist/pixi.min.js.map', dependencies), new URL('pixi.min.js.map', vendor)),
    copyFile(new URL('pixi.js/LICENSE', dependencies), new URL('pixi-LICENSE.txt', vendor)),
]);
