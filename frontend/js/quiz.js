export const modes = {
    practice: { name: 'Practice', count: 4, duration: null, track: 1, color: '#80eaff' },
    easy: { name: 'Easy', count: 4, duration: 197512, track: 2, color: '#80ffc3' },
    medium: { name: 'Medium', count: 6, duration: 327344, track: 3, color: '#ffdf80' },
    nightmare: { name: 'Nightmare', count: 8, duration: 357487, track: 4, color: '#ff808d' },
};

export function shuffle(values) {
    const items = [...values];
    for (let index = items.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
}

function textKey(text) {
    return text.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]+/gu, '');
}

export function canPlay(pairs, count) {
    return new Set(pairs.map(pair => textKey(pair.source.text))).size >= count
        && new Set(pairs.flatMap(pair => pair.translations.map(item => textKey(item.text)))).size >= count;
}

function promptOrder(entries, modeId) {
    const byLength = [...entries].sort((a, b) => a.source.text.length - b.source.text.length);
    const half = Math.ceil(byLength.length / 2);
    const short = byLength.slice(0, half);
    const long = byLength.slice(half);
    if (modeId === 'nightmare') return [...shuffle(long), ...shuffle(short)];
    if (modeId === 'medium') return shuffle(entries);
    return [...shuffle(short), ...shuffle(long)];
}

export function makeQuestion(decks, modeId, previousId) {
    const mode = modes[modeId];
    const directions = modeId === 'practice' ? [true] : modeId === 'easy' ? [false] : shuffle([true, false]);
    for (const [language, entries] of shuffle(Object.entries(decks))) {
        const order = promptOrder(entries, modeId);
        const prompts = [...order.filter(pair => pair.source.id !== previousId), ...order.filter(pair => pair.source.id === previousId)];
        for (const fromEnglish of directions) {
            for (const pair of prompts) {
                const prompt = fromEnglish ? pair.translations[0] : pair.source;
                const correct = fromEnglish ? pair.source : pair.translations[0];
                const promptKey = textKey(prompt.text);
                const accepted = new Set(entries.flatMap(candidate => {
                    if (fromEnglish) {
                        return candidate.translations.some(item => textKey(item.text) === promptKey)
                            ? [textKey(candidate.source.text)] : [];
                    }
                    return textKey(candidate.source.text) === promptKey
                        ? candidate.translations.map(item => textKey(item.text)) : [];
                }));
                const options = [correct.text];
                for (const other of shuffle(entries)) {
                    const candidate = fromEnglish ? other.source : other.translations[0];
                    const key = textKey(candidate.text);
                    if (accepted.has(key)) continue;
                    accepted.add(key);
                    options.push(candidate.text);
                    if (options.length === mode.count) {
                        return { language, pair, fromEnglish, prompt, correct: correct.text, options: shuffle(options) };
                    }
                }
            }
        }
    }
    return null;
}

export function pointsForAnswer(fails, milliseconds) {
    return Math.max(0, 100 - 75 * fails - milliseconds / 500);
}
