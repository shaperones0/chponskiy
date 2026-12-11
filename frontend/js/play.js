import { findSentences, languages, selectedLanguages } from './examples.js';
import { canPlay, makeQuestion, modes, pointsForAnswer } from './quiz.js';

const byId = id => document.getElementById(id);

export function setupPlay({ storage, audio, showGame, onReviewChange }) {
    const buttons = [...document.querySelectorAll('#level-view button[data-mode]')];
    const retry = byId('retry-game');
    const status = byId('game-status');
    const overlay = byId('overlays');
    const transition = byId('level-transition');
    const loading = byId('level-loading');
    const questionText = byId('question');
    const answers = byId('answers');
    const end = byId('end-round');
    const again = byId('play-again');
    const back = byId('back-to-levels');
    const actions = byId('round-actions');
    let generation = 0;
    let timer;
    let lastMode;
    let state;

    function announce(message, canRetry = false) {
        status.textContent = message;
        status.hidden = !message;
        retry.hidden = !canRetry;
    }

    function cancel() {
        generation++;
        clearTimeout(timer);
        audio.stop();
        state = undefined;
        clearOverlay();
        buttons.forEach(button => { button.disabled = false; });
        announce('');
        showGame();
    }

    async function deck(language, count) {
        try {
            const pairs = await findSentences(language);
            if (canPlay(pairs, count)) {
                storage.rememberDeck(language, pairs);
                return { language, pairs };
            }
        } catch (error) {
            if (!canPlay(storage.decks[language], count)) throw error;
        }
        const cached = storage.decks[language];
        return { language, pairs: canPlay(cached, count) ? cached : [] };
    }

    function renderQuestion(question) {
        state.question = question;
        state.fails = 0;
        state.questionStart = performance.now();

        const { tag } = languages[question.language];
        questionText.textContent = question.prompt.text;
        questionText.lang = question.fromEnglish ? 'en' : tag;
        answers.replaceChildren(...question.options.map(text => {
            const column = document.createElement('div');
            column.className = 'col';
            const button = document.createElement('button');
            button.className = 'btn btn-lg btn-outline-dark w-100 h-100';
            button.type = 'button';
            button.lang = question.fromEnglish ? tag : 'en';
            button.textContent = text;
            button.addEventListener('click', () => answer(button, text));
            column.append(button);
            return column;
        }));
        questionText.focus({ preventScroll: true });
    }

    function answer(button, text) {
        if (!state) return;
        if (state.end && performance.now() >= state.end) {
            finish(true);
            return;
        }
        if (text !== state.question.correct) {
            state.fails++;
            button.disabled = true;
            button.classList.replace('btn-outline-dark', 'btn-danger');
            audio.effect('fail');
            storage.addSentence(state.question.pair, 'missed');
            onReviewChange();
            answers.querySelector('button:not(:disabled)')?.focus();
            return;
        }

        const thousands = Math.floor(state.score / 1000);
        state.score += pointsForAnswer(state.fails, performance.now() - state.questionStart);
        audio.effect('success1');
        if (Math.floor(state.score / 1000) > thousands) audio.effect('1up');
        const next = makeQuestion(state.decks, lastMode, state.question.pair.source.id);
        if (next) renderQuestion(next);
        else finish(false);
    }

    function finish(completed) {
        if (!state) return;
        clearTimeout(timer);
        const score = Math.floor(state.score);
        state = undefined;
        audio.stop();
        if (completed) {
            storage.recordScore(lastMode, score);
            audio.effect('clear');
        }
        questionText.lang = 'en';
        questionText.textContent = 'Score: ' + score;
        answers.replaceChildren();
        end.hidden = true;
        actions.hidden = false;
        questionText.focus();
    }

    function clearOverlay() {
        transition.replaceChildren();
        overlay.style.removeProperty('background-color');
        loading.hidden = true;
    }

    async function expand(color, point) {
        const circle = document.createElement('div');
        circle.className = 'circle';
        circle.style.left = point.x + 'px';
        circle.style.top = point.y + 'px';
        circle.style.backgroundColor = color;
        const farX = Math.max(point.x, innerWidth - point.x);
        const farY = Math.max(point.y, innerHeight - point.y);
        circle.style.setProperty('--circle-scale', String(2 * Math.hypot(farX, farY) + 4));
        transition.append(circle);
        const animation = circle.getAnimations()[0];
        if (animation) await animation.finished.catch(() => {});
    }

    async function start(id, event) {
        const bounds = event.currentTarget.getBoundingClientRect();
        const point = event.detail ? { x: event.clientX, y: event.clientY }
            : { x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 };
        cancel();
        const token = generation;
        const mode = modes[id];
        lastMode = id;
        buttons.forEach(button => { button.disabled = true; });
        audio.effect('enter');
        audio.prepare(mode.track);

        let waiting = true;
        const request = Promise.allSettled(selectedLanguages(storage.language).map(language => deck(language, mode.count)))
            .then(results => { waiting = false; return results; });
        await expand(mode.color, point);
        if (token !== generation) return;
        overlay.style.backgroundColor = mode.color;
        transition.replaceChildren();
        loading.hidden = !waiting;

        const decks = await request;
        if (token !== generation) return;
        const usable = Object.fromEntries(decks.flatMap(result =>
            result.status === 'fulfilled' && result.value.pairs.length
                ? [[result.value.language, result.value.pairs]] : []
        ));
        const question = makeQuestion(usable, id);
        clearOverlay();
        if (!question) {
            audio.stop();
            buttons.forEach(button => { button.disabled = false; });
            announce(decks.some(result => result.status === 'rejected')
                ? 'Could not load sentences from Tatoeba. Try again.'
                : 'Not enough sentence translations for this level. Try again.', true);
            retry.focus();
            return;
        }

        showGame(id);
        end.hidden = false;
        actions.hidden = true;
        state = { decks: usable, score: 0, end: mode.duration ? performance.now() + mode.duration : null };
        renderQuestion(question);
        audio.start();
        if (mode.duration) timer = setTimeout(() => finish(true), mode.duration);
    }

    buttons.forEach(button => button.addEventListener('click', event => start(button.dataset.mode, event)));
    retry.addEventListener('click', event => start(lastMode, event));
    again.addEventListener('click', event => start(lastMode, event));
    end.addEventListener('click', () => finish(false));
    back.addEventListener('click', () => {
        cancel();
        byId('btn-' + lastMode).focus();
    });
    return { cancel };
}
