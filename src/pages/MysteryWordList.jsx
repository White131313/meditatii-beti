import React, { useEffect, useState } from 'react';
import { ArrowLeft, Play, Printer } from 'lucide-react';
import { Link } from '../components/LocalizedLink';
import { useInitialData } from '../lib/initialData';
import { CATEGORIES, GAME_PATH, GENDER_LABEL, categoryById, listPath, oneOf, twoOf } from '../lib/mysteryWord';

const T = {
    RO: {
        back: 'Înapoi la joc',
        heading: (c) => `Cuvântul misterios: substantive – ${c}`,
        intro: (c) =>
            `Toate cele 500 de substantive din categoria „${c}”, în ordine alfabetică, cu răspunsurile corecte pentru cele trei niveluri ale jocului: cum se numără (un/o, doi/două), genul, forma cu articol hotărât la singular și la plural și traducerea în maghiară.`,
        otherLists: 'Listele pe categorii',
        print: 'Tipărește lista',
        play: 'Joacă cu aceste cuvinte',
        loading: 'Se încarcă lista...',
        colWord: 'Substantiv · numărare',
        colArticle: 'Articol hotărât (sg. – pl.)',
        colHu: 'Maghiară',
        letters: 'Litere',
        total: (n) => `${n} de substantive`,
        signature: 'Învățăm româna cu Beatrice',
        genderShort: { m: 'm.', f: 'f.', n: 'n.' },
    },
    HU: {
        back: 'Vissza a játékhoz',
        heading: (c) => `A rejtélyes szó: főnevek – ${c}`,
        intro: (c) =>
            `A(z) „${c}” kategória mind az 500 főneve ábécérendben, a játék három szintjének helyes válaszaival: hogyan számoljuk (un/o, doi/două), a szó neme, határozott névelős alakja egyes és többes számban, valamint a magyar fordítás.`,
        otherLists: 'Szólisták kategóriánként',
        print: 'Lista nyomtatása',
        play: 'Játssz ezekkel a szavakkal',
        loading: 'A lista betöltése...',
        colWord: 'Főnév · számolás',
        colArticle: 'Határozott névelő (e. sz. – t. sz.)',
        colHu: 'Magyarul',
        letters: 'Betűk',
        total: (n) => `${n} főnév`,
        signature: 'Învățăm româna cu Beatrice',
        genderShort: { m: 'hn.', f: 'nn.', n: 'sn.' },
    },
};

/**
 * Cuvintele categoriei. La pre-randare vin prin datele inițiale (window.__INITIAL_DATA__.wordList,
 * doar pe pagina listei), ca HTML-ul să fie complet și hidratarea identică; altfel (navigare în
 * aplicație, `npm run dev`) se încarcă separat, ca lista de 2.000 de cuvinte să nu stea în pachetul principal.
 */
function useWordList(categoryId) {
    const initial = useInitialData().wordList;
    const fromInitial = initial && initial.category === categoryId ? initial.words : null;
    const [loaded, setLoaded] = useState(null);

    useEffect(() => {
        if (fromInitial) return undefined;
        let alive = true;
        import('../data/cuvantulMisterios.js').then((module) => {
            if (alive) setLoaded({ category: categoryId, words: module.WORDS[categoryId] || [] });
        });
        return () => {
            alive = false;
        };
    }, [categoryId, fromInitial]);

    return fromInitial || (loaded && loaded.category === categoryId ? loaded.words : null);
}

/** Împarte lista (deja sortată alfabetic) pe litera inițială. */
function groupByLetter(words) {
    const groups = [];
    for (const word of words) {
        const letter = word.ro.charAt(0).toLocaleUpperCase('ro');
        const last = groups[groups.length - 1];
        if (last && last.letter === letter) last.words.push(word);
        else groups.push({ letter, words: [word] });
    }
    return groups;
}

export default function MysteryWordList({ categoryId, lang = 'RO' }) {
    const t = T[lang] || T.RO;
    const category = categoryById(categoryId);
    const name = category[lang] || category.RO;
    const words = useWordList(categoryId);
    const groups = words ? groupByLetter(words) : [];

    return (
        <div className="min-h-screen font-montserrat bg-gradient-to-b from-crem-100 via-lila-50 to-roz-50 pt-24 sm:pt-28 lg:pt-32 pb-14 px-4 print:bg-white print:pt-0">
            <div className="max-w-5xl mx-auto">
                <header className="bg-white/85 rounded-[2rem] p-5 sm:p-8 shadow-[0_20px_50px_-30px_rgba(116,83,201,0.45)] mb-6 print-plain">
                    <Link to={GAME_PATH} className="no-print inline-flex items-center gap-2 text-sm font-bold text-lila-600 hover:text-lila-700 mb-4">
                        <ArrowLeft size={16} /> {t.back}
                    </Link>
                    <h1 className="text-2xl sm:text-4xl font-black text-lila-900 tracking-tight mb-3">
                        {category.emoji} {t.heading(name)}
                    </h1>
                    <p className="text-base sm:text-lg text-lila-800/80 leading-relaxed max-w-3xl">{t.intro(name)}</p>

                    <div className="no-print mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
                        <Link
                            to={`${GAME_PATH}?categorie=${category.slug}`}
                            className="inline-flex items-center gap-2 px-5 h-12 rounded-2xl bg-gradient-to-r from-lila-500 to-roz-500 text-white font-extrabold shadow-md hover:brightness-105 transition"
                        >
                            <Play size={18} className="fill-white" /> {t.play}
                        </Link>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex items-center gap-2 px-5 h-12 rounded-2xl bg-white border-2 border-lila-200 text-lila-700 font-bold hover:bg-lila-50 transition"
                        >
                            <Printer size={18} /> {t.print}
                        </button>
                    </div>

                    <nav className="no-print mt-5" aria-label={t.otherLists}>
                        <p className="text-xs font-black uppercase tracking-widest text-lila-400 mb-2">{t.otherLists}</p>
                        <ul className="flex flex-wrap gap-2">
                            {CATEGORIES.map((c) => (
                                <li key={c.id}>
                                    <Link
                                        to={listPath(c)}
                                        aria-current={c.id === category.id ? 'page' : undefined}
                                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold border transition ${
                                            c.id === category.id
                                                ? 'bg-lila-500 border-lila-500 text-white'
                                                : 'bg-white border-lila-100 text-lila-700 hover:border-lila-300'
                                        }`}
                                    >
                                        {c.emoji} {c[lang] || c.RO}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </header>

                {!words ? (
                    <p className="text-center text-lila-600 font-bold py-16">{t.loading}</p>
                ) : (
                    <>
                        <nav className="no-print bg-white/70 rounded-2xl px-4 py-3 mb-5 flex flex-wrap gap-1.5" aria-label={t.letters}>
                            {groups.map((group, i) => (
                                <a
                                    key={group.letter}
                                    href={`#litera-${i}`}
                                    className="w-9 h-9 rounded-xl bg-white border border-lila-100 text-lila-700 font-extrabold flex items-center justify-center hover:bg-lila-100 transition"
                                >
                                    {group.letter}
                                </a>
                            ))}
                        </nav>

                        <div className="bg-white rounded-[1.5rem] sm:rounded-[2rem] shadow-sm overflow-hidden print-plain">
                            <table className="w-full text-left border-collapse">
                                <caption className="sr-only">{t.heading(name)}</caption>
                                <thead className="bg-lila-50 text-lila-700 text-xs sm:text-sm uppercase tracking-wider">
                                    <tr>
                                        <th scope="col" className="px-3 sm:px-5 py-3 font-black">{t.colWord}</th>
                                        <th scope="col" className="px-3 sm:px-5 py-3 font-black">{t.colArticle}</th>
                                        <th scope="col" className="px-3 sm:px-5 py-3 font-black">{t.colHu}</th>
                                    </tr>
                                </thead>
                                {groups.map((group, i) => (
                                    <tbody key={group.letter}>
                                        <tr>
                                            <th
                                                colSpan={3}
                                                id={`litera-${i}`}
                                                scope="colgroup"
                                                className="scroll-mt-32 bg-gradient-to-r from-roz-50 to-menta-50 px-3 sm:px-5 py-2 text-lg font-black text-roz-500"
                                            >
                                                {group.letter}
                                            </th>
                                        </tr>
                                        {group.words.map((word) => (
                                            <tr key={word.ro} className="border-t border-lila-50 align-top">
                                                <td className="px-3 sm:px-5 py-2.5">
                                                    <span className="font-extrabold text-lila-900 text-base sm:text-lg" lang="ro">{word.ro}</span>
                                                    <span
                                                        className="ml-2 inline-block px-1.5 rounded-md bg-lila-50 text-lila-600 text-xs font-bold align-middle"
                                                        title={lang === 'HU' ? `${GENDER_LABEL[word.g].HU} (${GENDER_LABEL[word.g].RO})` : GENDER_LABEL[word.g].RO}
                                                    >
                                                        {lang === 'HU' ? t.genderShort[word.g] : GENDER_LABEL[word.g].RO}
                                                    </span>
                                                    <span className="block text-sm text-lila-600" lang="ro">
                                                        {oneOf(word)} – {twoOf(word)}
                                                        {word.alt && word.alt.pl ? ` / ${word.alt.pl.join(', ')}` : ''}
                                                    </span>
                                                </td>
                                                <td className="px-3 sm:px-5 py-2.5 text-sm sm:text-base font-semibold text-lila-800" lang="ro">
                                                    {word.art} – {word.artPl}
                                                    {word.alt && word.alt.artPl ? ` / ${word.alt.artPl.join(', ')}` : ''}
                                                </td>
                                                <td className="px-3 sm:px-5 py-2.5 text-sm sm:text-base text-lila-800" lang="hu">
                                                    {word.hu.join(', ')}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                ))}
                            </table>
                        </div>

                        <p className="text-center text-sm font-bold text-lila-500 mt-4">{t.total(words.length)}</p>
                    </>
                )}

                <p className="text-center mt-6 text-sm sm:text-base font-semibold italic text-lila-600">✦ {t.signature} ✦</p>
            </div>
        </div>
    );
}
