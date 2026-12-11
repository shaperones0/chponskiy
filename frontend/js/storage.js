const key = 'chponskiy.study.v1';

function readEntries(value, validate) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter(([id, entry]) => validate(id, entry)));
}

export function studyStorage(onUnavailable) {
    let data;
    try {
        data = JSON.parse(localStorage.getItem(key)) || {};
    } catch (error) {
        if (!(error instanceof SyntaxError)) onUnavailable();
        data = {};
    }

    let review = readEntries(data.review, (id, value) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)
        && (value === 'saved' || value === 'missed'));
    let bests = readEntries(data.bests, (id, value) => ['easy', 'medium', 'nightmare'].includes(id)
        && Number.isSafeInteger(value) && value >= 0);
    let muted = data.muted === true;

    function save() {
        try {
            localStorage.setItem(key, JSON.stringify({ review, bests, muted }));
        } catch {
            onUnavailable();
        }
    }

    return {
        get review() { return review; },
        get bests() { return bests; },
        get muted() { return muted; },
        setWord(id, reason) {
            review = { ...review, [id]: reason };
            save();
        },
        removeWord(id) {
            delete review[id];
            save();
        },
        setBest(mode, score) {
            if (Object.hasOwn(bests, mode) && bests[mode] >= score) return false;
            bests = { ...bests, [mode]: score };
            save();
            return true;
        },
        setMuted(value) {
            muted = value;
            save();
        },
    };
}
