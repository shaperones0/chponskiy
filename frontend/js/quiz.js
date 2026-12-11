const writing = ['japanese', 'chinese'];
const withReadings = ['japanese', 'chinese', 'kana', 'pinyin'];
const allForms = ['english', ...withReadings];
const fromEnglish = fields => fields.map(field => ['english', field]);
const bothDirections = fields => [...fromEnglish(fields), ...fields.map(field => [field, 'english'])];

export const modes = {
    practice: { name: 'Practice', count: 4, duration: null, track: 1, caption: 'Untimed · 4 choices', pairs: fromEnglish(writing) },
    easy: { name: 'Easy', count: 4, duration: 197512, track: 2, caption: '3:17 · 4 choices', pairs: bothDirections(writing) },
    medium: { name: 'Medium', count: 6, duration: 327344, track: 3, caption: '5:27 · 6 choices', pairs: bothDirections(withReadings) },
    nightmare: { name: 'Nightmare', count: 8, duration: 357487, track: 4, caption: '5:57 · 8 choices', pairs: allForms.flatMap(from => allForms.filter(to => to !== from).map(to => [from, to])) },
};

export function shuffle(values) {
    const items = [...values];
    for (let index = items.length - 1; index > 0; index--) {
        const other = Math.floor(Math.random() * (index + 1));
        [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
}

export function makeQuestion(words, mode, previousId) {
    for (const [from, to] of shuffle(mode.pairs)) {
        for (const word of shuffle(words).filter(entry => entry.id !== previousId)) {
            const answers = new Set([word[to]]);
            for (const distractor of shuffle(words)) {
                if (distractor[from] !== word[from]) answers.add(distractor[to]);
                if (answers.size === mode.count) {
                    return { word, from, to, choices: shuffle(answers), correct: word[to] };
                }
            }
        }
    }
    throw new Error('There are too few distinct vocabulary entries for this mode.');
}

export function pointsForAnswer(fails, milliseconds) {
    return Math.max(0, 100 - 75 * fails - milliseconds / 500);
}
