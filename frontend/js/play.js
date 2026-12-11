import { formLabels, formLanguages } from './glossary.js';
import { makeQuestion, modes, pointsForAnswer } from './quiz.js';

const byId = id => document.getElementById(id);

export function setupPlay({ storage, audio, onWordsChanged }) {
    const picker = byId('mode-picker');
    const round = byId('round');
    const result = byId('round-result');
    const feedback = byId('answer-feedback');
    const questionText = byId('question');
    const answers = byId('answers');
    const status = byId('play-status');
    let words = [];
    let state;
    let lastMode;
    let timer;

    function stop() {
        clearInterval(timer);
        audio.stop();
        state = undefined;
    }

    function reset() {
        stop();
        round.hidden = true;
        result.hidden = true;
        picker.hidden = false;
        status.textContent = '';
    }

    function nextQuestion() {
        const question = makeQuestion(words, state.mode, state.question?.word.id);
        state.question = question;
        state.fails = 0;
        state.questionStart = performance.now();
        questionText.textContent = question.word[question.from];
        questionText.lang = formLanguages[question.from];
        byId('round-direction').textContent = `${formLabels[question.from]} → ${formLabels[question.to]}`;

        const buttons = question.choices.map(choice => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'answer';
            button.textContent = choice;
            button.lang = formLanguages[question.to];
            button.addEventListener('click', () => answer(button, choice));
            return button;
        });
        answers.replaceChildren(...buttons);
        questionText.focus({ preventScroll: true });
    }

    function answer(button, choice) {
        if (!state) return;
        if (state.end && performance.now() >= state.end) {
            finish(true);
            return;
        }
        if (choice !== state.question.correct) {
            audio.effect('fail');
            button.disabled = true;
            state.fails++;
            const { id } = state.question.word;
            state.misses.add(id);
            if (!Object.hasOwn(storage.review, id)) {
                storage.setWord(id, 'missed');
                onWordsChanged();
            }
            feedback.textContent = 'Try another answer.';
            answers.querySelector('button:not(:disabled)')?.focus();
            return;
        }
        audio.effect('success1');
        const previous = Math.floor(state.score / 1000);
        state.score += pointsForAnswer(state.fails, performance.now() - state.questionStart);
        state.correct++;
        if (Math.floor(state.score / 1000) > previous) audio.effect('1up');
        byId('round-score').textContent = `${Math.floor(state.score)} pts`;
        feedback.textContent = 'Correct.';
        nextQuestion();
    }

    function tick() {
        if (!state) return;
        const remaining = Math.max(0, Math.ceil((state.end - performance.now()) / 1000));
        if (remaining === 0) {
            finish(true);
            return;
        }
        const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
        const time = byId('round-time');
        if (time.textContent !== clock) time.textContent = clock;
    }

    function finish(completed) {
        if (!state) return;
        const { score, correct, misses, mode } = state;
        stop();
        if (completed) audio.effect('clear');
        const points = Math.floor(score);
        const newBest = completed && storage.setBest(lastMode, points);
        round.hidden = true;
        result.hidden = false;
        result.dataset.mode = lastMode;
        const title = byId('result-title');
        title.textContent = completed ? `${mode.name} complete` : `${mode.name} ended`;
        byId('result-score').textContent = `${points} pts`;
        byId('result-detail').textContent = `${correct} correct · ${misses.size} to review${newBest ? ' · New personal best' : ''}`;
        title.focus();
    }

    function start(id) {
        const mode = modes[id];
        reset();
        lastMode = id;
        state = { mode, score: 0, correct: 0, misses: new Set(), end: null };
        picker.hidden = true;
        round.hidden = false;
        round.dataset.mode = id;
        byId('round-mode').textContent = mode.name;
        byId('round-score').textContent = '0 pts';
        byId('round-time').textContent = mode.duration ? '' : 'Untimed';
        feedback.textContent = '';
        try {
            nextQuestion();
        } catch (error) {
            reset();
            status.textContent = error.message;
            return;
        }
        audio.effect('enter');
        audio.start(mode.track);
        if (mode.duration) {
            state.end = performance.now() + mode.duration;
            timer = setInterval(tick, 200);
            tick();
        }
        round.scrollIntoView({ block: 'nearest' });
    }

    for (const [id, mode] of Object.entries(modes)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'panel mode-card';
        button.dataset.mode = id;
        button.disabled = true;
        const heading = document.createElement('strong');
        heading.textContent = mode.name;
        const description = document.createElement('span');
        description.className = 'hint';
        description.textContent = mode.caption;
        button.append(heading, description);
        button.addEventListener('click', () => start(id));
        picker.append(button);
    }
    byId('end-round').addEventListener('click', () => finish(false));
    byId('play-again').addEventListener('click', () => start(lastMode));
    byId('pick-mode').addEventListener('click', () => { reset(); picker.querySelector('button').focus(); });
    return {
        reset,
        setWords(entries) {
            words = entries;
            for (const button of picker.querySelectorAll('button')) button.disabled = !entries.length;
        },
    };
}
