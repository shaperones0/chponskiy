import { validLanguage, validPair } from './examples.js';

const key = 'chponskiy.sentences.v1';
export const scoredModes = ['easy', 'medium', 'nightmare'];

function readObject(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function readPairs(value) {
    return Array.isArray(value) ? value.filter(validPair).slice(0, 50) : [];
}

export function studyStorage(onUnavailable) {
    let saved = {};
    let oldMute = false;
    try {
        const current = localStorage.getItem(key);
        if (current) saved = readObject(JSON.parse(current));
        else oldMute = JSON.parse(localStorage.getItem('chponskiy.study.v1'))?.muted === true;
    } catch (error) {
        if (!(error instanceof SyntaxError)) onUnavailable();
    }

    const review = Array.isArray(saved.review) ? saved.review.filter(entry =>
        entry && validPair(entry.pair) && ['saved', 'missed'].includes(entry.reason)
    ).slice(0, 100) : [];
    const scores = Object.fromEntries(scoredModes.map(mode => {
        const entries = readObject(saved.scores)[mode];
        return [mode, Array.isArray(entries)
            ? entries.filter(score => Number.isSafeInteger(score) && score >= 0).sort((a, b) => b - a).slice(0, 10)
            : []];
    }));
    const decks = Object.fromEntries(['jpn', 'cmn'].map(language => [
        language, readPairs(readObject(saved.decks)[language]).filter(pair => pair.language === language),
    ]));
    let language = validLanguage(saved.language) ? saved.language : 'both';
    let muted = saved.muted === true || oldMute;

    function save() {
        try {
            localStorage.setItem(key, JSON.stringify({ review, scores, decks, muted, language }));
        } catch {
            onUnavailable();
        }
    }

    return {
        review,
        scores,
        decks,
        get muted() { return muted; },
        get language() { return language; },
        setLanguage(value) {
            if (value === language) return;
            language = value;
            save();
        },
        setMuted(value) {
            muted = value;
            save();
        },
        rememberDeck(language, pairs) {
            if (decks[language] === pairs) return;
            decks[language] = pairs;
            save();
        },
        hasSentence(id) {
            return review.some(entry => entry.pair.source.id === id);
        },
        addSentence(pair, reason) {
            if (this.hasSentence(pair.source.id)) return;
            review.unshift({ pair, reason });
            if (review.length > 100) review.pop();
            save();
        },
        removeSentence(id) {
            const index = review.findIndex(entry => entry.pair.source.id === id);
            if (index < 0) return;
            review.splice(index, 1);
            save();
        },
        recordScore(mode, score) {
            scores[mode] = [...scores[mode], score].sort((a, b) => b - a).slice(0, 10);
            save();
        },
    };
}
