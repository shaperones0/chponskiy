import { findSentences, languages, selectedLanguages, sentenceLink, validateLookup } from './examples.js';
import { createAudio, startBackdrop } from './media.js';
import { setupPlay } from './play.js';
import { scoredModes, studyStorage } from './storage.js';

const byId = id => document.getElementById(id);
const sections = [...document.querySelectorAll('[data-view]')];
const links = [...document.querySelectorAll('#header a')];
const languageSelect = byId('sentence-language');
const searchField = byId('sentence-query');
const results = byId('sentence-results');
const searchStatus = byId('sentence-status');
const retry = byId('retry-search');
const reviewList = byId('review-list');
let activeView = 'home';
let gameMode;
let searchGeneration = 0;
let setBackdrop = () => {};

function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (className) element.className = className;
    return element;
}

const storage = studyStorage(() => { byId('storage-status').hidden = false; });
const audio = createAudio(storage.muted);
const play = setupPlay({ storage, audio, showGame, onReviewChange: syncSavedButtons });

function showGame(mode) {
    gameMode = mode;
    document.documentElement.dataset.bsTheme = mode ? 'light' : 'dark';
    if (mode) document.body.dataset.mode = mode;
    else delete document.body.dataset.mode;
    byId('header').hidden = Boolean(mode);
    byId('play-view').hidden = !mode;
    for (const section of sections) section.hidden = Boolean(mode) || section.dataset.view !== activeView;
    setBackdrop(!mode);
}

function attribution(item) {
    const author = typeof item.owner === 'string' && item.owner ? ' · ' + item.owner : '';
    const license = typeof item.license === 'string' && item.license ? ' · ' + item.license : '';
    const link = node('a', 'Tatoeba' + author + license, 'small text-body-secondary');
    link.href = sentenceLink(item);
    return link;
}

function savedButtonState(button, saved) {
    button.textContent = saved ? 'Saved for review' : 'Save for review';
    button.setAttribute('aria-pressed', String(saved));
}

function syncSavedButtons() {
    for (const button of results.querySelectorAll('button[data-sentence]')) {
        savedButtonState(button, storage.hasSentence(Number(button.dataset.sentence)));
    }
}

function sentenceCard(pair, reviewEntry) {
    const item = node('article', undefined, 'sentence-item py-3');
    const { name, tag } = languages[pair.language];
    const label = reviewEntry ? name + (reviewEntry.reason === 'missed' ? ' · Missed in play' : ' · Saved') : name;
    const phrase = node('p', pair.source.text, 'fs-5 mb-0');
    phrase.lang = tag;
    const details = node('details', undefined, 'mt-2');
    details.append(node('summary', 'Show English translation'));
    for (const translation of pair.translations) {
        const answer = node('p', translation.text, 'mb-0 mt-2');
        answer.lang = 'en';
        details.append(answer, attribution(translation));
    }
    const actions = node('div', undefined, 'mt-2');
    const button = node('button', undefined, 'btn btn-sm btn-outline-primary');
    button.type = 'button';
    const id = pair.source.id;
    if (reviewEntry) {
        button.textContent = 'Remove from review';
        button.addEventListener('click', () => {
            const index = storage.review.indexOf(reviewEntry);
            storage.removeSentence(id);
            syncSavedButtons();
            renderReview();
            const buttons = reviewList.querySelectorAll('button');
            (buttons[Math.min(index, buttons.length - 1)] || byId('review-title')).focus();
        });
    } else {
        button.dataset.sentence = id;
        savedButtonState(button, storage.hasSentence(id));
        button.addEventListener('click', () => {
            if (storage.hasSentence(id)) storage.removeSentence(id);
            else storage.addSentence(pair, 'saved');
            syncSavedButtons();
        });
    }
    actions.append(button);
    item.append(node('p', label, 'small text-body-secondary mb-1'), phrase, attribution(pair.source), details, actions);
    return item;
}

function resetSearch() {
    searchGeneration++;
    searchField.removeAttribute('aria-invalid');
    searchStatus.textContent = '';
    results.removeAttribute('aria-busy');
    results.replaceChildren();
    retry.hidden = true;
}

async function searchSentences() {
    resetSearch();
    const generation = searchGeneration;
    const term = searchField.value;
    const language = languageSelect.value;
    const invalid = validateLookup(term, language);
    if (invalid) {
        searchStatus.textContent = invalid;
        searchField.setAttribute('aria-invalid', 'true');
        searchField.focus();
        return;
    }
    searchStatus.textContent = 'Searching Tatoeba…';
    results.setAttribute('aria-busy', 'true');

    const responses = await Promise.allSettled(selectedLanguages(language).map(code => findSentences(code, term)));
    if (generation !== searchGeneration) return;
    results.removeAttribute('aria-busy');
    const matches = responses.flatMap(response => response.status === 'fulfilled' ? response.value : []);
    const failed = responses.some(response => response.status === 'rejected');
    retry.hidden = !failed;
    if (failed) {
        searchStatus.textContent = matches.length
            ? 'Some results could not be loaded. You can try again.'
            : 'Could not load sentences from Tatoeba. Try again.';
    } else {
        searchStatus.textContent = matches.length
            ? matches.length + (matches.length === 1 ? ' sentence found.' : ' sentences found.')
            : 'No sentences found. Try another word or language.';
    }
    results.replaceChildren(...matches.map(pair => sentenceCard(pair)));
}

function renderLeaderboard() {
    for (const mode of scoredModes) {
        const pane = byId(mode + '-tab-pane');
        const scores = storage.scores[mode];
        if (!scores.length) {
            pane.replaceChildren(node('p', 'Finish a timed round to add a score.', 'text-center p-3 mb-0'));
            continue;
        }
        const table = node('table', undefined, 'table text-center');
        const head = table.createTHead().insertRow();
        for (const text of ['Rank', 'Score']) {
            const cell = node('th', text);
            cell.scope = 'col';
            head.append(cell);
        }
        const body = table.createTBody();
        scores.forEach((score, index) => {
            const row = body.insertRow();
            row.insertCell().textContent = index + 1;
            row.insertCell().textContent = score;
        });
        pane.replaceChildren(table);
    }
}

function renderReview() {
    reviewList.replaceChildren(...(storage.review.length ? storage.review.map(entry => sentenceCard(entry.pair, entry))
        : [node('p', 'Save sentences from search or miss one in a round to review it here.', 'mb-0')]));
}

function route(focus = false) {
    const target = location.hash.slice(1);
    const section = sections.find(item => item.dataset.view === target) || sections[0];
    activeView = section.dataset.view;
    play.cancel();
    for (const link of links) {
        if (link.hash === '#' + activeView) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
    }
    if (activeView === 'leaderboard') renderLeaderboard();
    if (activeView === 'review') renderReview();
    if (focus) byId(section.getAttribute('aria-labelledby')).focus();
}

byId('mute').checked = storage.muted;
byId('mute').addEventListener('change', event => {
    storage.setMuted(event.target.checked);
    audio.setMuted(storage.muted);
});
languageSelect.value = storage.language;
languageSelect.addEventListener('change', () => {
    storage.setLanguage(languageSelect.value);
    resetSearch();
});
searchField.addEventListener('input', resetSearch);
byId('sentence-form').addEventListener('submit', event => { event.preventDefault(); searchSentences(); });
retry.addEventListener('click', searchSentences);
window.addEventListener('hashchange', () => route(true));

route();
startBackdrop(byId('backdrop')).then(update => {
    if (!update) return;
    setBackdrop = update;
    setBackdrop(!gameMode);
});
