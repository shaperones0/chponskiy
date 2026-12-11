import { findExamples, lookupLanguages, validateLookup } from './examples.js';
import { filterWords, loadGlossary } from './glossary.js';
import { createAudio, startBackdrop } from './media.js';
import { setupPlay } from './play.js';
import { modes } from './quiz.js';
import { studyStorage } from './storage.js';

const byId = id => document.getElementById(id);
const nav = [...document.querySelectorAll('[data-nav]')];
const views = [...document.querySelectorAll('[data-view]')];
const wordList = byId('glossary-list');
const saveWord = byId('save-word');
const search = byId('glossary-search');
const level = byId('glossary-level');
const exampleTerm = byId('example-term');
const exampleLanguage = byId('example-language');
const exampleStatus = byId('example-status');
const examples = byId('examples');
const retry = byId('retry-examples');
const translations = byId('translations');
const sound = byId('sound');
let words = [];
let wordsById = new Map();
let view = 'vocabulary';
let activeWord;
let exampleRequest = 0;
let pendingWord;

function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
}

const storage = studyStorage(() => {
    const storageMessage = byId('storage-message');
    storageMessage.hidden = false;
    storageMessage.textContent = 'Browser storage is unavailable. Progress will last until you close this page.';
});
const audio = createAudio(storage.muted);
const play = setupPlay({ storage, audio, onWordsChanged: updateSaved });

function updateSound() {
    sound.setAttribute('aria-pressed', String(!storage.muted));
    sound.textContent = storage.muted ? 'Sound off' : 'Sound on';
}

function reviewEntries() {
    return words.filter(word => Object.hasOwn(storage.review, word.id));
}

function updateSaved() {
    const count = reviewEntries().length;
    const badge = byId('nav-count');
    badge.hidden = !count;
    badge.textContent = count;
    if (activeWord) {
        const saved = Object.hasOwn(storage.review, activeWord.id);
        saveWord.setAttribute('aria-pressed', String(saved));
        saveWord.textContent = saved ? 'Saved for review' : 'Save word';
    }
}

function translation(label, value, reading, lang, readingLang = lang) {
    const tile = node('div', undefined, 'translation');
    const written = node('strong', value);
    written.lang = lang;
    const pronounced = node('span', reading);
    pronounced.lang = readingLang;
    tile.append(node('span', label), written, pronounced);
    return tile;
}

function clearExamples() {
    exampleRequest++;
    exampleTerm.removeAttribute('aria-invalid');
    examples.removeAttribute('aria-busy');
    examples.replaceChildren();
    retry.hidden = true;
    exampleStatus.textContent = '';
}

function selectWord(word) {
    activeWord = word;
    byId('word-title').textContent = word.english;
    byId('word-level').textContent = `Level ${word.level}`;
    translations.replaceChildren(
        translation('Japanese', word.japanese, word.kana, 'ja'),
        translation('Mandarin', word.chinese, word.pinyin, 'zh-Hans', 'zh-Latn-pinyin'),
    );
    exampleTerm.value = exampleLanguage.value === 'jpn' ? word.japanese : word.chinese;
    clearExamples();
    for (const button of wordList.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button.dataset.word === word.id));
    }
    saveWord.disabled = false;
    updateSaved();
}

function renderGlossary() {
    const matches = filterWords(words, search.value, level.value);
    const status = byId('glossary-status');
    status.textContent = matches.length === words.length ? `${words.length} words` : `${matches.length} of ${words.length} words`;
    if (!matches.length) {
        wordList.replaceChildren();
        status.textContent = 'No words match your filters.';
        return;
    }
    const items = matches.map(word => {
        const item = node('li');
        const button = node('button', word.english, 'word-option');
        button.type = 'button';
        button.dataset.word = word.id;
        button.setAttribute('aria-pressed', String(word === activeWord));
        const writing = node('small', word.japanese);
        writing.lang = 'ja';
        button.append(writing);
        button.addEventListener('click', () => selectWord(word));
        item.append(button);
        return item;
    });
    wordList.replaceChildren(...items);
    wordList.scrollTop = 0;
}

function attribution(item) {
    const author = typeof item.owner === 'string' && item.owner ? ` · ${item.owner}` : '';
    const license = typeof item.license === 'string' ? ` · ${item.license}` : '';
    const source = node('a', `Tatoeba${author}${license}`);
    source.href = `https://tatoeba.org/en/sentences/show/${item.id}`;
    return source;
}

function renderExample({ sentence, translation: english }, language) {
    const item = node('article', undefined, 'example');
    const phrase = node('p', sentence.text);
    phrase.lang = lookupLanguages[language];
    const details = node('details');
    details.append(node('summary', 'Show English translation'), node('p', english.text), attribution(english));
    item.append(phrase, attribution(sentence), details);
    return item;
}

async function lookup() {
    clearExamples();
    const token = exampleRequest;
    const term = exampleTerm.value;
    const language = exampleLanguage.value;
    const invalid = validateLookup(term, language);
    if (invalid) {
        exampleTerm.setAttribute('aria-invalid', 'true');
        exampleStatus.textContent = invalid;
        exampleTerm.focus();
        return;
    }
    examples.setAttribute('aria-busy', 'true');
    exampleStatus.textContent = 'Finding examples…';
    try {
        const matches = await findExamples(term, language);
        if (token !== exampleRequest) return;
        exampleStatus.textContent = matches.length
            ? `${matches.length} ${matches.length === 1 ? 'example' : 'examples'} found.`
            : 'No examples found. Try another word or language.';
        examples.replaceChildren(...matches.map(match => renderExample(match, language)));
    } catch {
        if (token !== exampleRequest) return;
        exampleStatus.textContent = 'Could not load examples. Try again in a moment.';
        retry.hidden = false;
    } finally {
        if (token === exampleRequest) examples.removeAttribute('aria-busy');
    }
}

function renderReview() {
    const saved = reviewEntries();
    const list = byId('review-words');
    byId('review-status').textContent = saved.length ? `${saved.length} to review` : '';
    if (!saved.length) list.replaceChildren(node('li', 'Save a vocabulary card or miss a word in a round to add it here.', 'hint'));
    else {
        list.replaceChildren(...saved.map((word, index) => {
            const item = node('li');
            const description = node('div');
            const link = node('a', word.english);
            link.href = `#vocabulary?word=${encodeURIComponent(word.id)}`;
            const jp = node('span', word.japanese);
            jp.lang = 'ja';
            const zh = node('span', word.chinese);
            zh.lang = 'zh-Hans';
            const forms = node('p', undefined, 'hint');
            forms.append(jp, ' · ', zh, storage.review[word.id] === 'missed' ? ' · Missed in play' : ' · Saved');
            description.append(link, forms);
            const remove = node('button', 'Remove', 'action quiet');
            remove.type = 'button';
            remove.setAttribute('aria-label', `Remove ${word.english} from review`);
            remove.addEventListener('click', () => {
                storage.removeWord(word.id);
                updateSaved();
                renderReview();
                const buttons = list.querySelectorAll('button');
                (buttons[Math.min(index, buttons.length - 1)] || byId('review-title')).focus();
            });
            item.append(description, remove);
            return item;
        }));
    }
    const scores = Object.entries(modes).filter(([, mode]) => mode.duration).map(([id, mode]) => {
        const line = node('div');
        line.dataset.mode = id;
        line.append(node('dt', mode.name), node('dd', Object.hasOwn(storage.bests, id) ? `${storage.bests[id]} pts` : '—'));
        return line;
    });
    byId('personal-bests').replaceChildren(...scores);
}

function route(focus = false) {
    const [target, query] = location.hash.slice(1).split('?');
    if (['content', 'examples-title'].includes(target)) return;
    const next = views.some(section => section.id === target) ? target : 'vocabulary';
    if (view === 'play' && next !== 'play') play.reset();
    view = next;
    for (const section of views) section.hidden = section.id !== view;
    for (const link of nav) {
        if (link.dataset.nav === view) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }

    if (view === 'vocabulary') {
        pendingWord = new URLSearchParams(query).get('word');
        if (wordsById.has(pendingWord)) selectWord(wordsById.get(pendingWord));
    } else if (view === 'review') renderReview();

    const heading = byId(`${view}-title`);
    document.title = `Chponskiy! — ${heading.textContent}`;
    if (focus) heading.focus();
}

sound.addEventListener('click', () => {
    storage.setMuted(!storage.muted);
    audio.setMuted(storage.muted);
    updateSound();
});
saveWord.addEventListener('click', () => {
    const { id } = activeWord;
    if (Object.hasOwn(storage.review, id)) storage.removeWord(id);
    else storage.setWord(id, 'saved');
    updateSaved();
});
search.addEventListener('input', renderGlossary);
level.addEventListener('change', renderGlossary);
exampleTerm.addEventListener('input', clearExamples);
exampleLanguage.addEventListener('change', () => {
    if (activeWord && [activeWord.japanese, activeWord.chinese].includes(exampleTerm.value)) {
        exampleTerm.value = exampleLanguage.value === 'jpn' ? activeWord.japanese : activeWord.chinese;
    }
    clearExamples();
});
byId('examples-form').addEventListener('submit', event => { event.preventDefault(); lookup(); });
retry.addEventListener('click', lookup);
window.addEventListener('hashchange', () => route(true));

updateSound();
route();
// Let vocabulary start loading before WebGL initialization.
loadGlossary().then(entries => {
    words = entries;
    wordsById = new Map(words.map(word => [word.id, word]));
    const levels = [...new Set(words.map(word => word.level))].sort((a, b) => a - b);
    level.append(...levels.map(value => new Option(`Level ${value}`, value)));
    selectWord(wordsById.get(pendingWord) || wordsById.get('water') || words[0]);
    renderGlossary();
    play.setWords(words);
    if (view === 'review') renderReview();
}).catch(() => {
    byId('word-title').textContent = 'Vocabulary unavailable';
    byId('glossary-status').textContent = 'Reload the page to try again.';
    byId('play-status').textContent = 'Reload the page to load the quiz vocabulary.';
});
startBackdrop(byId('backdrop'));
