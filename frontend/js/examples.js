export const languages = {
    jpn: { name: 'Japanese', tag: 'ja' },
    cmn: { name: 'Mandarin', tag: 'zh' },
};

const endpoint = 'https://api.tatoeba.org/v1/sentences';
const recent = new Map();

export function selectedLanguages(language) {
    return Object.hasOwn(languages, language) ? [language] : Object.keys(languages);
}

export function validLanguage(language) {
    return language === 'both' || Object.hasOwn(languages, language);
}

export function sentenceLink(sentence) {
    return 'https://tatoeba.org/en/sentences/show/' + sentence.id;
}

export function validateLookup(term, language) {
    if (!validLanguage(language)) return 'Choose a language.';
    if (!term.trim()) return 'Enter a word or phrase to search.';
    if ([...term.trim()].length > 60) return 'Use 60 characters or fewer.';
    return '';
}

function validSentence(item) {
    return item && Number.isSafeInteger(item.id) && item.id > 0
        && typeof item.text === 'string' && item.text.trim() && item.text.length <= 240
        && !item.is_unapproved;
}

export function validPair(pair) {
    return pair && Object.hasOwn(languages, pair.language) && validSentence(pair.source)
        && Array.isArray(pair.translations) && pair.translations.length > 0
        && pair.translations.every(validSentence);
}

function sentenceData({ id, text, owner, license }) {
    return {
        id,
        text: text.trim(),
        owner: typeof owner === 'string' ? owner.slice(0, 60) : '',
        license: typeof license === 'string' ? license.slice(0, 60) : '',
    };
}

async function requestSentences(language, term) {
    const query = new URLSearchParams({
        lang: language,
        sort: term ? 'relevance' : 'random',
        limit: term ? '10' : '50',
        showtrans: 'matching',
        'trans:lang': 'eng',
        'trans:is_direct': 'yes',
        is_unapproved: 'no',
    });
    if (term) query.set('q', term);
    const response = await fetch(endpoint + '?' + query, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Tatoeba is unavailable.');
    const { data } = await response.json();
    if (!Array.isArray(data)) throw new Error('Tatoeba returned unexpected data.');

    return data.filter(item => validSentence(item) && item.lang === language).flatMap(item => {
        const translations = Array.isArray(item.translations) ? item.translations.filter(translation =>
            validSentence(translation) && translation.lang === 'eng' && translation.is_direct
            && translation.text.trim().split(/\s+/).length >= 2
        ).map(sentenceData) : [];
        return translations.length ? [{ language, source: sentenceData(item), translations }] : [];
    });
}

export function findSentences(language, term = '') {
    const query = term.trim().normalize('NFC');
    const key = language + ':' + query;
    if (recent.has(key)) return recent.get(key);

    const request = requestSentences(language, query).then(pairs => {
        // An undersized game request should be retried on the next play.
        if (!query && pairs.length < 8 && recent.get(key) === request) recent.delete(key);
        return pairs;
    }).catch(error => {
        if (recent.get(key) === request) recent.delete(key);
        throw error;
    });
    if (recent.size >= 24) recent.delete(recent.keys().next().value);
    recent.set(key, request);
    return request;
}
