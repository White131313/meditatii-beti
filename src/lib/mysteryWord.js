// Logica jocului „Cuvântul misterios”: categorii, niveluri, forme cerute și verificarea răspunsurilor.
// Fără React, ca să poată fi folosită și de lista de cuvinte și de scripturi.

export const GAME_PATH = '/copii/cuvantul-misterios';

/** Categoriile jocului: id-ul din date → slug-ul paginii cu lista de cuvinte. */
export const CATEGORIES = [
    { id: 'copii', slug: 'copii', emoji: '🧸', RO: 'Copii', HU: 'Gyerekek' },
    { id: 'clasa8', slug: 'clasa-a-viii-a', emoji: '🎒', RO: 'Clasa a VIII-a', HU: 'VIII. osztály' },
    { id: 'clasa10', slug: 'clasa-a-x-a', emoji: '🎓', RO: 'Clasa a X-a', HU: 'X. osztály' },
    { id: 'adulti', slug: 'adulti', emoji: '💼', RO: 'Adulți', HU: 'Felnőttek' },
];

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];

export const listPath = (category) => `${GAME_PATH}/lista/${category.slug}`;

export const LEVELS = ['gen', 'traducere', 'articol'];

export const ROUND_SIZES = [10, 20, 50, 100, 250, 500];

export const GENDER_LABEL = {
    m: { RO: 'masculin', HU: 'hímnem' },
    f: { RO: 'feminin', HU: 'nőnem' },
    n: { RO: 'neutru', HU: 'semlegesnem' },
};

export const NUMBER_LABEL = {
    sg: { RO: 'singular', HU: 'egyes szám' },
    pl: { RO: 'plural', HU: 'többes szám' },
};

/** „un/o” + singular: masculin și neutru → un, feminin → o. */
export const oneOf = (word) => `${word.g === 'f' ? 'o' : 'un'} ${word.ro}`;

/** „doi/două” + plural: masculin → doi, feminin și neutru → două. */
export const twoOf = (word, plural = word.pl) => `${word.g === 'm' ? 'doi' : 'două'} ${plural}`;

export const pluralForms = (word) => [word.pl, ...((word.alt && word.alt.pl) || [])];
export const articulatedForms = (word) => [word.art, ...((word.alt && word.alt.art) || [])];
export const articulatedPluralForms = (word) => [word.artPl, ...((word.alt && word.alt.artPl) || [])];

// ---------------------------------------------------------------------------
// Normalizare

const DIACRITICS = {
    ă: 'a', â: 'a', î: 'i', ș: 's', ț: 't',
    á: 'a', é: 'e', í: 'i', ó: 'o', ö: 'o', ő: 'o', ú: 'u', ü: 'u', ű: 'u',
};

/** Litere mici, spații simple, ş/ţ (sedilă) → ș/ț, fără punctuație la capete. */
export function normalize(text) {
    return String(text || '')
        .normalize('NFC')
        .toLowerCase()
        .replace(/ş/g, 'ș')
        .replace(/ţ/g, 'ț')
        .replace(/ã/g, 'ă')
        .replace(/õ/g, 'ő')
        .replace(/û/g, 'ű')
        .replace(/[’`´]/g, "'")
        .replace(/[.,!?;:„”"«»()]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export const stripDiacritics = (text) => text.replace(/[ăâîșțáéíóöőúüű]/g, (ch) => DIACRITICS[ch] || ch);

/**
 * Compară un răspuns cu formele acceptate.
 * @returns {{ score: 1|0.5|0, hint: null|'diacritics'|'numeral'|'form' }}
 *   1 = corect; 0.5 = corect fără diacritice, sau (cu `numeral`) doar una din părți bună; 0 = greșit.
 */
export function gradeText(answer, accepted, { numeral = false } = {}) {
    const given = normalize(answer);
    if (!given) return { score: 0, hint: null };
    const options = accepted.map(normalize);
    if (options.includes(given)) return { score: 1, hint: null };
    if (options.map(stripDiacritics).includes(stripDiacritics(given))) return { score: 0.5, hint: 'diacritics' };
    if (numeral && given.includes(' ')) {
        // Jumătate de punct când doar una din cele două părți e bună:
        // „două carte” (numeral bun, formă greșită) sau „un carte” (formă bună, numeral greșit).
        const split = (s) => [s.slice(0, s.indexOf(' ')), stripDiacritics(s.slice(s.indexOf(' ') + 1))];
        const [num, rest] = split(given);
        for (const option of options) {
            const [okNum, okRest] = split(option);
            if (num === okNum) return { score: 0.5, hint: 'form' };
            if (rest === okRest) return { score: 0.5, hint: 'numeral' };
        }
    }
    return { score: 0, hint: null };
}

/** Traducerea maghiară: fără articol („a ház”, „egy ház”), orice variantă acceptată. */
export function gradeTranslation(answer, accepted) {
    const cleaned = normalize(answer).replace(/^(a|az|egy) /, '');
    return gradeText(cleaned, accepted);
}

export const statusFromScore = (score) => (score >= 1 ? 'correct' : score >= 0.5 ? 'partial' : 'wrong');

export const POINTS = { correct: 10, partial: 5, wrong: 0, revealed: 0 };

/**
 * Notează răspunsul scris la un cuvânt, pe nivel. `shown` = forma afișată la nivelul „gen” ('sg' | 'pl').
 * @returns {{ status: 'correct'|'partial'|'wrong', score: number, parts: Array<{key:string, score:number, hint:string|null}> }}
 */
export function gradeWritten(level, word, answers, shown = 'sg') {
    let parts = [];
    if (level === 'gen') {
        const sameForm = pluralForms(word).includes(word.ro);
        parts = [
            { key: 'one', ...gradeText(answers.one, [oneOf(word)], { numeral: true }) },
            { key: 'two', ...gradeText(answers.two, pluralForms(word).map((p) => twoOf(word, p)), { numeral: true }) },
            { key: 'gender', score: answers.gender === word.g ? 1 : 0, hint: null },
            { key: 'number', score: answers.number === shown || (sameForm && answers.number) ? 1 : 0, hint: null },
        ];
    } else if (level === 'traducere') {
        parts = [{ key: 'hu', ...gradeTranslation(answers.hu, word.hu) }];
    } else {
        parts = [
            { key: 'art', ...gradeText(answers.art, articulatedForms(word)) },
            { key: 'artPl', ...gradeText(answers.artPl, articulatedPluralForms(word)) },
        ];
    }
    const score = parts.reduce((sum, p) => sum + p.score, 0) / parts.length;
    return { status: statusFromScore(score), score, parts };
}

/** Amestecă o copie a listei (Fisher–Yates). */
export function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

/** Stele pentru procentul obținut: 3 (≥90%), 2 (≥70%), 1 (≥40%), 0. */
export const starsFor = (percent) => (percent >= 90 ? 3 : percent >= 70 ? 2 : percent >= 40 ? 1 : 0);
