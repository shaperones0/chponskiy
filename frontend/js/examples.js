export const lookupLanguages = { jpn: 'ja', cmn: 'zh-Hans' };
const endpoint = 'https://api.tatoeba.org/v1/sentences';
const recentLookups = new Map();

export function validateLookup(term, language) {
    if (!Object.hasOwn(lookupLanguages, language)) return 'Choose Japanese or Mandarin.';
    if (!term.trim()) return 'Enter a Japanese or Mandarin word.';
    if ([...term.trim()].length > 60) return 'Use 60 characters or fewer.';
    return '';
}

function usableSentence(sentence) {
    return sentence && Number.isSafeInteger(sentence.id) && sentence.id > 0
        && typeof sentence.text === 'string' && sentence.text.trim() && !sentence.is_unapproved;
}

async function fetchExamples(term, language) {
    const query = new URLSearchParams({
        lang: language, q: term, sort: 'relevance', limit: '5', showtrans: 'matching',
        'trans:lang': 'eng', 'trans:is_direct': 'yes', is_unapproved: 'no',
    });
    const response = await fetch(`${endpoint}?${query}`, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Tatoeba returned ${response.status}`);
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error('Unexpected sentence data');

    return data.filter(usableSentence).flatMap(sentence => {
        const translation = Array.isArray(sentence.translations)
            && sentence.translations.find(item => usableSentence(item) && item.lang === 'eng' && item.is_direct);
        return translation ? [{ sentence, translation }] : [];
    });
}

export function findExamples(term, language) {
    const word = term.trim().normalize('NFC');
    const key = `${language}:${word}`;
    if (recentLookups.has(key)) return recentLookups.get(key);

    const request = fetchExamples(word, language).catch(error => {
        if (recentLookups.get(key) === request) recentLookups.delete(key);
        throw error;
    });
    if (recentLookups.size >= 32) recentLookups.delete(recentLookups.keys().next().value);
    recentLookups.set(key, request);
    return request;
}
