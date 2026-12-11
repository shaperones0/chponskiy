import { findSentences, languages, selectedLanguages, sentenceLink } from './examples.js';
import { canPlay, makeQuestion, modes, pointsForAnswer } from './quiz.js';

const byId = id => document.getElementById(id);

export function setupPlay({ storage, audio, showGame, onReviewChange }) {
    const buttons = [...document.querySelectorAll('#level-view button[data-mode]')];
    const retry = byId('retry-game');
    const status = byId('game-status');
    const overlay = byId('overlays');
    const questionText = byId('question');
    const answers = byId('answers');
    const feedback = byId('answer-feedback');
    const source = byId('round-source');
    const end = byId('end-round');
    const again = byId('play-again');
    const back = byId('back-to-levels');
    let generation = 0;
    let timer;
    let transition;
    let lastMode;
    let state;

    function announce(message, canRetry = false) {
        status.textContent = message;
        status.hidden = !message;
        retry.hidden = !canRetry;
    }

    function cancel() {
        generation++;
        clearTimeout(transition);
        clearInterval(timer);
        audio.stop();
        state = undefined;
        overlay.replaceChildren();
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

        const { name, tag } = languages[question.language];
        byId('direction').textContent = question.fromEnglish ? 'English → ' + name : name + ' → English';
        questionText.textContent = question.prompt.text;
        questionText.lang = question.fromEnglish ? 'en' : tag;
        source.href = sentenceLink(question.prompt);
        const author = question.prompt.owner ? ' · ' + question.prompt.owner : '';
        const license = question.prompt.license ? ' · ' + question.prompt.license : '';
        source.textContent = 'Tatoeba' + author + license;
        source.hidden = false;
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
            feedback.textContent = 'Try another answer.';
            answers.querySelector('button:not(:disabled)')?.focus();
            return;
        }

        const thousands = Math.floor(state.score / 1000);
        state.score += pointsForAnswer(state.fails, performance.now() - state.questionStart);
        audio.effect('success1');
        if (Math.floor(state.score / 1000) > thousands) audio.effect('1up');
        const next = makeQuestion(state.decks, lastMode, state.question.pair.source.id);
        feedback.textContent = 'Correct.';
        if (next) renderQuestion(next);
        else finish(false);
    }

    function tick() {
        const remaining = Math.max(0, Math.ceil((state.end - performance.now()) / 1000));
        if (remaining === 0) {
            finish(true);
            return;
        }
        const clock = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
        const time = byId('round-time');
        if (time.textContent !== clock) time.textContent = clock;
    }

    function finish(completed) {
        if (!state) return;
        clearInterval(timer);
        const score = Math.floor(state.score);
        state = undefined;
        audio.stop();
        if (completed) {
            storage.recordScore(lastMode, score);
            audio.effect('clear');
        }
        questionText.lang = 'en';
        questionText.textContent = 'Score: ' + score;
        feedback.textContent = completed ? 'Saved to your leaderboard.' : '';
        byId('round-time').textContent = '';
        byId('direction').textContent = modes[lastMode].name;
        source.hidden = true;
        answers.replaceChildren();
        end.hidden = true;
        again.hidden = false;
        back.hidden = false;
        questionText.focus();
    }

    function enter(decks, question, mode, point) {
        function beginRound() {
            overlay.replaceChildren();
            showGame(lastMode);
            end.hidden = false;
            again.hidden = true;
            back.hidden = true;
            feedback.textContent = '';
            state = { decks, score: 0, end: mode.duration ? performance.now() + mode.duration : null };
            renderQuestion(question);
            audio.start();
            if (mode.duration) {
                tick();
                timer = setInterval(tick, 200);
            } else byId('round-time').textContent = 'Untimed';
        }

        if (!point || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            beginRound();
            return;
        }
        const circle = document.createElement('div');
        circle.className = 'circle';
        circle.style.left = point.x + 'px';
        circle.style.top = point.y + 'px';
        circle.style.backgroundColor = mode.color;
        overlay.append(circle);
        transition = setTimeout(beginRound, 500);
    }

    async function start(id, event) {
        cancel();
        const token = generation;
        const mode = modes[id];
        lastMode = id;
        const point = event.detail ? { x: event.clientX, y: event.clientY } : null;
        buttons.forEach(button => { button.disabled = true; });
        announce('Loading sentences…');
        audio.effect('enter');
        audio.prepare(mode.track);

        const decks = await Promise.allSettled(selectedLanguages(storage.language).map(language => deck(language, mode.count)));
        if (token !== generation) return;
        const usable = Object.fromEntries(decks.flatMap(result =>
            result.status === 'fulfilled' && result.value.pairs.length
                ? [[result.value.language, result.value.pairs]] : []
        ));
        const question = makeQuestion(usable, id);
        if (!question) {
            audio.stop();
            buttons.forEach(button => { button.disabled = false; });
            announce(decks.some(result => result.status === 'rejected')
                ? 'Could not load sentences from Tatoeba. Try again.'
                : 'Not enough sentence translations for this level. Try again.', true);
            retry.focus();
            return;
        }
        announce('');
        enter(usable, question, mode, point);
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
