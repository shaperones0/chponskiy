export const formLabels = {
    english: 'English', japanese: 'Japanese', kana: 'Kana', chinese: 'Mandarin', pinyin: 'Pinyin',
};

export const formLanguages = { english: 'en', japanese: 'ja', kana: 'ja', chinese: 'zh-Hans', pinyin: 'zh-Latn-pinyin' };

export async function loadGlossary() {
    const response = await fetch(new URL('../glossary.json', import.meta.url));
    if (!response.ok) throw new Error('Vocabulary could not be loaded');
    const words = await response.json();
    if (!Array.isArray(words) || !words.length) throw new Error('Vocabulary is empty');
    return words;
}

function searchKey(value) {
    return value.normalize('NFKC').toLowerCase();
}

function withoutTones(value) {
    return searchKey(value).normalize('NFD').replace(/\p{Mark}/gu, '');
}

export function filterWords(words, query, level) {
    const key = searchKey(query.trim());
    const pinyinKey = withoutTones(key);
    return words.filter(word => (!level || word.level === Number(level)) && (
        [word.english, word.japanese, word.kana, word.chinese, word.pinyin].some(text => searchKey(text).includes(key))
        || (pinyinKey && withoutTones(word.pinyin).includes(pinyinKey))
    ));
}
