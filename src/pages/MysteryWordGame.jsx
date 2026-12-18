import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Eye, Flame, ListChecks, Mic, PenLine, RotateCcw, Share2, SlidersHorizontal, Volume2, X, Zap } from 'lucide-react';
import { Link } from '../components/LocalizedLink';
import TeacherAvatar from '../components/mystery/TeacherAvatar';
import Confetti from '../components/mystery/Confetti';
import { SpeechBubble, StarRow, DiacriticsBar, OptionCard, SectionTitle } from '../components/mystery/ui';
import { UI, TEACHER, pick } from '../components/mystery/messages';
import { localizePath } from '../lib/seoRoutes';
import {
    CATEGORIES,
    LEVELS,
    ROUND_SIZES,
    GENDER_LABEL,
    NUMBER_LABEL,
    GAME_PATH,
    POINTS,
    categoryById,
    listPath,
    gradeWritten,
    oneOf,
    twoOf,
    pluralForms,
    articulatedForms,
    articulatedPluralForms,
    shuffle,
    starsFor,
} from '../lib/mysteryWord';

// ---------------------------------------------------------------------------
// Progres salvat în browser (XP total și cel mai bun rezultat pe categorie × nivel)

const STORAGE_KEY = 'cuvantul-misterios:v1';

function loadProgress() {
    try {
        const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
        if (saved && typeof saved.xp === 'number') return { xp: saved.xp, best: saved.best || {} };
    } catch {
        // localStorage indisponibil (mod privat) sau date vechi: pornim de la zero.
    }
    return { xp: 0, best: {} };
}

function saveProgress(progress) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
        // Fără salvare: jocul merge oricum.
    }
}

/** Setările din link (?categorie=clasa-a-viii-a&nivel=articol&cuvinte=20&mod=oral), ca profesorul să trimită o rundă gata aleasă. */
function settingsFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const category = CATEGORIES.find((c) => c.slug === params.get('categorie'));
    const level = params.get('nivel');
    const size = Number(params.get('cuvinte'));
    const mode = params.get('mod');
    return {
        category: category ? category.id : 'copii',
        level: LEVELS.includes(level) ? level : 'gen',
        size: ROUND_SIZES.includes(size) ? size : 10,
        mode: mode === 'oral' ? 'oral' : 'written',
    };
}

const EMPTY_ANSWERS = { one: '', two: '', gender: null, number: null, hu: '', art: '', artPl: '' };

/** Cuvintele rundei; la nivelul „Număr și gen” se afișează când singularul, când pluralul. */
const buildItems = (words, level) =>
    words.map((word) => ({
        word,
        shown: level === 'gen' && !pluralForms(word).includes(word.ro) && Math.random() < 0.5 ? 'pl' : 'sg',
    }));

const displayedForm = (item) => (item.shown === 'pl' ? item.word.pl : item.word.ro);

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

function speak(text) {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ro-RO';
    const voice = synth.getVoices().find((v) => (v.lang || '').toLowerCase().startsWith('ro'));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;
    synth.speak(utterance);
}

const genderText = (g, lang) => (g ? (lang === 'HU' ? `${GENDER_LABEL[g].HU} (${GENDER_LABEL[g].RO})` : GENDER_LABEL[g].RO) : '');
const numberText = (n, lang) => (n ? (lang === 'HU' ? `${NUMBER_LABEL[n].HU} (${NUMBER_LABEL[n].RO})` : NUMBER_LABEL[n].RO) : '');

/** Rândurile cu răspunsul corect, pe nivel (folosite la verificare și la „Arată răspunsul”). */
function answerRows(level, item, t, lang) {
    const { word } = item;
    if (level === 'gen') {
        return [
            { key: 'one', label: 'un / o', correct: oneOf(word) },
            { key: 'two', label: 'doi / două', correct: twoOf(word), alt: pluralForms(word).slice(1).map((p) => twoOf(word, p)) },
            { key: 'gender', label: t.gender.replace(':', ''), correct: genderText(word.g, lang) },
            {
                key: 'number',
                label: t.number.replace(':', ''),
                correct: pluralForms(word).includes(word.ro)
                    ? `${numberText('sg', lang)} / ${numberText('pl', lang)}`
                    : numberText(item.shown, lang),
            },
        ];
    }
    if (level === 'traducere') {
        return [{ key: 'hu', label: lang === 'HU' ? 'magyarul' : 'în maghiară', correct: word.hu[0], alt: word.hu.slice(1) }];
    }
    return [
        { key: 'art', label: t.singular, correct: articulatedForms(word)[0], alt: articulatedForms(word).slice(1) },
        { key: 'artPl', label: t.plural, correct: articulatedPluralForms(word)[0], alt: articulatedPluralForms(word).slice(1) },
    ];
}

function givenText(key, answers, lang) {
    if (key === 'gender') return genderText(answers.gender, lang);
    if (key === 'number') return numberText(answers.number, lang);
    return answers[key] || '';
}

/** Rezumatul răspunsului corect, pentru lista de la final. */
function summary(level, word) {
    if (level === 'gen') return `${oneOf(word)} – ${twoOf(word)} · ${GENDER_LABEL[word.g].RO}`;
    if (level === 'traducere') return word.hu.join(' / ');
    return `${word.art} – ${word.artPl}`;
}

function givenSummary(level, answers, lang) {
    if (!answers) return '';
    const dash = (v) => v || '—';
    if (level === 'gen') {
        return `${dash(answers.one)} – ${dash(answers.two)} · ${dash(genderText(answers.gender, lang))} · ${dash(numberText(answers.number, lang))}`;
    }
    if (level === 'traducere') return dash(answers.hu);
    return `${dash(answers.art)} – ${dash(answers.artPl)}`;
}

const hasAnyAnswer = (answers) =>
    Boolean(answers) && Object.values(answers).some((v) => (typeof v === 'string' ? v.trim() : v));

const STATUS_STYLE = {
    correct: { box: 'bg-menta-50 border-menta-200', text: 'text-menta-700', icon: 'bg-menta-500', mood: 'happy' },
    partial: { box: 'bg-galben-100/70 border-galben-200', text: 'text-amber-700', icon: 'bg-galben-500', mood: 'encourage' },
    wrong: { box: 'bg-roz-50 border-roz-200', text: 'text-roz-600', icon: 'bg-roz-500', mood: 'encourage' },
    revealed: { box: 'bg-lila-50 border-lila-200', text: 'text-lila-700', icon: 'bg-lila-500', mood: 'thinking' },
};

function StatusIcon({ status, size = 'w-7 h-7' }) {
    const style = STATUS_STYLE[status] || STATUS_STYLE.wrong;
    return (
        <span className={`${size} shrink-0 rounded-full ${style.icon} text-white flex items-center justify-center font-black text-xs`}>
            {status === 'correct' ? <Check size={16} strokeWidth={3.5} /> : status === 'partial' ? '½' : status === 'revealed' ? <Eye size={15} strokeWidth={3} /> : <X size={16} strokeWidth={3.5} />}
        </span>
    );
}

const inputClass =
    'w-full h-14 sm:h-16 px-4 sm:px-5 rounded-2xl bg-white border-2 border-lila-100 text-xl sm:text-2xl font-semibold text-lila-900 placeholder:text-lila-300 placeholder:font-medium focus:outline-none focus:border-lila-400 focus:ring-4 focus:ring-lila-100 transition disabled:bg-lila-50/60';

const primaryButton =
    'inline-flex items-center justify-center gap-2 px-6 sm:px-8 h-14 rounded-2xl bg-gradient-to-r from-lila-500 to-roz-500 text-white text-lg font-extrabold shadow-[0_12px_24px_-12px_rgba(116,83,201,0.8)] hover:brightness-105 active:scale-[0.98] transition disabled:opacity-50';

const secondaryButton =
    'inline-flex items-center justify-center gap-2 px-5 sm:px-6 h-14 rounded-2xl bg-white border-2 border-lila-200 text-lila-700 text-base sm:text-lg font-bold hover:bg-lila-50 active:scale-[0.98] transition';

// ---------------------------------------------------------------------------

export default function MysteryWordGame({ lang = 'RO' }) {
    const t = UI[lang] || UI.RO;

    const [words, setWords] = useState(null);
    const [loadError, setLoadError] = useState(false);
    const [loadAttempt, setLoadAttempt] = useState(0);

    const [settings, setSettings] = useState(settingsFromUrl);
    const [progress, setProgress] = useState(loadProgress);
    const [copied, setCopied] = useState(null); // null | 'ok' | url (dacă nu am putut copia)

    const [phase, setPhase] = useState('setup'); // setup | play | results
    const [round, setRound] = useState(null); // { settings, items, results }
    const [index, setIndex] = useState(0);
    const [answers, setAnswers] = useState(EMPTY_ANSWERS);
    const [outcome, setOutcome] = useState(null); // rezultatul cuvântului curent, după verificare
    const [oralShown, setOralShown] = useState(false);
    const [streak, setStreak] = useState(0);
    const [bestStreak, setBestStreak] = useState(0);
    const [mood, setMood] = useState('welcome');
    const [message, setMessage] = useState(TEACHER.welcome);
    const [xpPop, setXpPop] = useState(null);
    const [confetti, setConfetti] = useState(0);
    const [summaryInfo, setSummaryInfo] = useState(null); // { percent, stars, record }
    const [onlyMistakes, setOnlyMistakes] = useState(false);

    const activeInput = useRef(null);
    const firstInput = useRef(null);
    const nextButton = useRef(null);
    const oralTimer = useRef(null);

    useEffect(() => {
        let alive = true;
        import('../data/cuvantulMisterios.js')
            .then((module) => alive && setWords(module.WORDS))
            .catch(() => alive && setLoadError(true));
        return () => {
            alive = false;
        };
    }, [loadAttempt]);

    useEffect(() => () => clearTimeout(oralTimer.current), []);

    // Pe calculator, cursorul sare direct în primul câmp; pe telefon nu deschidem tastatura singuri.
    useEffect(() => {
        if (phase !== 'play' || !round || round.settings.mode !== 'written') return;
        if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) firstInput.current?.focus({ preventScroll: true });
    }, [phase, round, index]);

    useEffect(() => {
        if (!outcome || !nextButton.current) return;
        nextButton.current.focus({ preventScroll: true });
        nextButton.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [outcome]);

    const updateSetting = (key, value) => setSettings((s) => ({ ...s, [key]: value }));

    const shareLink = async () => {
        const category = categoryById(settings.category);
        const query = new URLSearchParams({
            categorie: category.slug,
            nivel: settings.level,
            cuvinte: String(settings.size),
            mod: settings.mode === 'oral' ? 'oral' : 'scris',
        });
        const url = `${window.location.origin}${localizePath(GAME_PATH, lang)}?${query}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopied('ok');
        } catch {
            setCopied(url);
        }
    };

    const startRound = (roundSettings, pool) => {
        clearTimeout(oralTimer.current);
        const items = buildItems(pool, roundSettings.level);
        setRound({ settings: roundSettings, items, results: [] });
        setIndex(0);
        setAnswers(EMPTY_ANSWERS);
        setOutcome(null);
        setOralShown(false);
        setStreak(0);
        setBestStreak(0);
        setSummaryInfo(null);
        setOnlyMistakes(false);
        setMood('idle');
        setMessage(TEACHER.ask[roundSettings.level]);
        setPhase('play');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const startNew = (roundSettings = settings) =>
        startRound(roundSettings, shuffle(words[roundSettings.category]).slice(0, roundSettings.size));

    const startMistakes = () => {
        const mistakes = round.results.filter((r) => r.status !== 'correct').map((r) => r.item.word);
        startRound(round.settings, shuffle(mistakes));
    };

    const backToSetup = () => {
        clearTimeout(oralTimer.current);
        setPhase('setup');
        setMood('welcome');
        setMessage(TEACHER.welcome);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    /** Înregistrează rezultatul cuvântului curent și reacția profesoarei. */
    const record = (status, extra = {}) => {
        const item = round.items[index];
        const points = POINTS[status];
        const result = { item, status, points, answers: extra.answers || null, parts: extra.parts || null };
        setRound((r) => ({ ...r, results: [...r.results, result] }));
        setOutcome(result);

        const nextStreak = status === 'correct' ? streak + 1 : 0;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));

        if (status === 'correct') {
            setMood('happy');
            if (nextStreak >= 5 && nextStreak % 5 === 0) {
                setMessage(TEACHER.streak(nextStreak));
                setConfetti((c) => c + 1);
            } else {
                setMessage(pick(TEACHER.correct));
            }
        } else if (status === 'partial') {
            setMood('encourage');
            setMessage(pick(TEACHER.partial));
        } else if (status === 'revealed') {
            setMood('thinking');
            setMessage(pick(TEACHER.revealed));
        } else {
            setMood('encourage');
            setMessage(pick(TEACHER.wrong));
        }

        if (points) {
            setXpPop({ id: Date.now(), points });
            setProgress((p) => {
                const next = { ...p, xp: p.xp + points };
                saveProgress(next);
                return next;
            });
        }
        return result;
    };

    const checkAnswer = () => {
        if (outcome) return;
        const item = round.items[index];
        const graded = gradeWritten(round.settings.level, item.word, answers, item.shown);
        record(graded.status, { answers, parts: graded.parts });
    };

    const revealWritten = () => {
        if (outcome) return;
        record('revealed', { answers });
    };

    const finishRound = (results = round.results) => {
        clearTimeout(oralTimer.current);
        if (!results.length) {
            backToSetup();
            return;
        }
        const total = results.reduce((sum, r) => sum + (r.status === 'correct' ? 1 : r.status === 'partial' ? 0.5 : 0), 0);
        const percent = Math.round((total / results.length) * 100);
        const stars = starsFor(percent);
        const key = `${round.settings.category}:${round.settings.level}`;
        const previous = progress.best[key];
        const counts = results.length >= 10; // un record contează doar pe runde de cel puțin 10 cuvinte
        const isRecord = counts && (!previous || percent > previous.percent);
        if (isRecord) {
            setProgress((p) => {
                const next = { ...p, best: { ...p.best, [key]: { percent, stars } } };
                saveProgress(next);
                return next;
            });
        }
        setSummaryInfo({ percent, stars, record: isRecord && Boolean(previous) });
        setMood('results');
        setMessage(TEACHER.results[stars]);
        setConfetti((c) => c + 1);
        setPhase('results');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const goNext = () => {
        clearTimeout(oralTimer.current);
        if (index + 1 >= round.items.length) {
            finishRound();
            return;
        }
        setIndex((i) => i + 1);
        setAnswers(EMPTY_ANSWERS);
        setOutcome(null);
        setOralShown(false);
        setMood('idle');
        setMessage(TEACHER.ask[round.settings.level]);
        activeInput.current = null;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    /** Oral: profesorul (sau elevul) notează răspunsul spus; trecem singuri la cuvântul următor. */
    const gradeOral = (status) => {
        if (outcome) return;
        const result = record(status);
        const isLast = index + 1 >= round.items.length;
        oralTimer.current = setTimeout(() => {
            if (isLast) finishRound([...round.results, result]);
            else goNext();
        }, 1100);
    };

    const setAnswer = (key, value) => setAnswers((a) => ({ ...a, [key]: value }));

    const insertLetter = (letter) => {
        const el = activeInput.current || firstInput.current;
        if (!el || el.disabled) return;
        const start = el.selectionStart ?? el.value.length;
        const end = el.selectionEnd ?? start;
        const value = el.value.slice(0, start) + letter + el.value.slice(end);
        setAnswer(el.name, value);
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start + 1, start + 1);
        });
    };

    // Scurtături pentru modul oral: Spațiu = arată răspunsul, 1/2/3 = corect/parțial/greșit.
    useEffect(() => {
        if (phase !== 'play' || !round || round.settings.mode !== 'oral') return undefined;
        const onKey = (e) => {
            if (e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'BUTTON'].includes(e.target.tagName) && e.key === ' ') return;
            if (!oralShown && (e.key === ' ' || e.key === 'Enter')) {
                e.preventDefault();
                setOralShown(true);
                setMood('thinking');
            } else if (oralShown && !outcome && ['1', '2', '3'].includes(e.key)) {
                gradeOral(['correct', 'partial', 'wrong'][Number(e.key) - 1]);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    // -----------------------------------------------------------------------

    if (loadError) {
        return (
            <Shell>
                <div className="max-w-md mx-auto text-center bg-white rounded-[2rem] p-8 shadow-lg">
                    <TeacherAvatar mood="encourage" size="w-28 h-28" className="mx-auto mb-5" />
                    <p className="text-lg font-bold text-lila-900 mb-5">{t.loadError}</p>
                    <button
                        type="button"
                        className={primaryButton}
                        onClick={() => {
                            setLoadError(false);
                            setLoadAttempt((a) => a + 1);
                        }}
                    >
                        <RotateCcw size={20} /> {t.retry}
                    </button>
                </div>
            </Shell>
        );
    }

    if (phase === 'play' && round) {
        return (
            <Shell>
                <Confetti burst={confetti} />
                <PlayScreen
                    t={t}
                    lang={lang}
                    round={round}
                    index={index}
                    answers={answers}
                    outcome={outcome}
                    oralShown={oralShown}
                    streak={streak}
                    mood={mood}
                    message={message}
                    xp={progress.xp}
                    xpPop={xpPop}
                    activeInputRef={activeInput}
                    firstInputRef={firstInput}
                    nextButtonRef={nextButton}
                    onAnswer={setAnswer}
                    onInsert={insertLetter}
                    onCheck={checkAnswer}
                    onReveal={revealWritten}
                    onOralReveal={() => {
                        setOralShown(true);
                        setMood('thinking');
                    }}
                    onOralGrade={gradeOral}
                    onNext={goNext}
                    onQuit={() => finishRound()}
                />
            </Shell>
        );
    }

    if (phase === 'results' && round && summaryInfo) {
        return (
            <Shell>
                <Confetti burst={confetti} count={summaryInfo.stars >= 2 ? 140 : 80} />
                <ResultsScreen
                    t={t}
                    lang={lang}
                    round={round}
                    info={summaryInfo}
                    bestStreak={bestStreak}
                    mood={mood}
                    message={message}
                    onlyMistakes={onlyMistakes}
                    setOnlyMistakes={setOnlyMistakes}
                    onPlayAgain={() => startNew(round.settings)}
                    onMistakes={startMistakes}
                    onSetup={backToSetup}
                />
            </Shell>
        );
    }

    return (
        <Shell>
            <SetupScreen
                t={t}
                lang={lang}
                settings={settings}
                progress={progress}
                ready={Boolean(words)}
                mood={mood}
                message={message}
                copied={copied}
                onChange={updateSetting}
                onStart={() => startNew()}
                onShare={shareLink}
            />
        </Shell>
    );
}

function Shell({ children }) {
    return (
        <div className="min-h-screen font-montserrat bg-gradient-to-b from-crem-100 via-lila-50 to-roz-50 pt-24 sm:pt-28 lg:pt-32 pb-14 px-4 overflow-x-hidden">
            {children}
        </div>
    );
}

function Signature({ t, className = '' }) {
    return (
        <p className={`inline-flex items-center gap-2 text-sm sm:text-base font-semibold text-lila-600 ${className}`}>
            <span className="text-galben-500" aria-hidden="true">✦</span>
            <span className="italic">{t.signature}</span>
            <span className="text-roz-300" aria-hidden="true">✦</span>
        </p>
    );
}

// ---------------------------------------------------------------------------
// Ecranul de început

function SetupScreen({ t, lang, settings, progress, ready, mood, message, copied, onChange, onStart, onShare }) {
    const bestFor = (categoryId) => progress.best[`${categoryId}:${settings.level}`];
    const category = categoryById(settings.category);

    return (
        <div className="max-w-5xl mx-auto">
            {/* Titlu + profesoara */}
            <section className="relative bg-white/80 backdrop-blur rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-8 lg:p-10 shadow-[0_20px_50px_-28px_rgba(116,83,201,0.45)] border border-white mb-6 sm:mb-8">
                <div className="flex flex-col md:flex-row md:items-center gap-5 sm:gap-8">
                    <div className="flex items-center gap-4 sm:gap-6">
                        <TeacherAvatar mood={mood} size="w-28 h-28 sm:w-40 sm:h-40 lg:w-52 lg:h-52" />
                        <div className="md:hidden">
                            <h1 className="text-3xl sm:text-4xl font-black text-lila-900 leading-tight tracking-tight">{t.title}</h1>
                            <Signature t={t} className="mt-1" />
                        </div>
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="hidden md:block mb-4">
                            <h1 className="text-5xl lg:text-6xl font-black text-lila-900 leading-tight tracking-tight">{t.title}</h1>
                            <Signature t={t} className="mt-2" />
                        </div>
                        <p className="text-base sm:text-lg font-semibold text-lila-700/80 mb-4">{t.tagline}</p>
                        <SpeechBubble message={message} />
                    </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2 sm:gap-3">
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-galben-100 text-amber-700 text-sm font-extrabold">
                        <Zap size={16} className="fill-galben-300" /> {progress.xp} XP · {t.totalXp}
                    </span>
                    <Link
                        to={listPath(category)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-menta-50 text-menta-700 border border-menta-200 text-sm font-bold hover:bg-menta-100 transition"
                    >
                        <ListChecks size={16} /> {t.wordList}
                    </Link>
                </div>
            </section>

            <div className="space-y-7 sm:space-y-9">
                <section>
                    <SectionTitle number={1}>{t.stepCategory}</SectionTitle>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {CATEGORIES.map((c) => {
                            const best = bestFor(c.id);
                            return (
                                <OptionCard key={c.id} selected={settings.category === c.id} onClick={() => onChange('category', c.id)}>
                                    <span className="block text-3xl sm:text-4xl mb-2" aria-hidden="true">{c.emoji}</span>
                                    <span className="block text-lg sm:text-xl font-extrabold text-lila-900 leading-tight">{c[lang] || c.RO}</span>
                                    <span className="block text-sm font-semibold text-lila-500 mt-1">{t.wordsCount(500)}</span>
                                    {best ? (
                                        <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-600" title={t.best}>
                                            {'★'.repeat(best.stars)}
                                            <span className="text-lila-300">{'★'.repeat(3 - best.stars)}</span>
                                            <span className="ml-1 text-lila-500">{best.percent}%</span>
                                        </span>
                                    ) : null}
                                </OptionCard>
                            );
                        })}
                    </div>
                </section>

                <section>
                    <SectionTitle number={2}>{t.stepLevel}</SectionTitle>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                        {LEVELS.map((level, i) => (
                            <OptionCard key={level} selected={settings.level === level} onClick={() => onChange('level', level)}>
                                <span className="text-xs font-black uppercase tracking-widest text-roz-500">
                                    {lang === 'HU' ? `${i + 1}. szint` : `Nivelul ${i + 1}`}
                                </span>
                                <span className="block text-xl font-extrabold text-lila-900 mt-1">{t.levels[level].name}</span>
                                <span className="block text-sm sm:text-base font-medium text-lila-700/80 mt-1">{t.levels[level].desc}</span>
                                <span className="mt-3 inline-block px-3 py-1.5 rounded-xl bg-lila-50 text-lila-700 text-sm font-semibold">
                                    {t.levels[level].example}
                                </span>
                            </OptionCard>
                        ))}
                    </div>
                </section>

                <section>
                    <SectionTitle number={3}>{t.stepSize}</SectionTitle>
                    <div className="flex flex-wrap gap-2 sm:gap-3">
                        {ROUND_SIZES.map((size) => (
                            <button
                                key={size}
                                type="button"
                                aria-pressed={settings.size === size}
                                onClick={() => onChange('size', size)}
                                className={`min-w-16 sm:min-w-20 h-14 px-4 rounded-2xl text-lg sm:text-xl font-extrabold border-2 transition active:scale-95 ${
                                    settings.size === size
                                        ? 'bg-gradient-to-br from-menta-300 to-menta-500 text-white border-transparent shadow-[0_10px_20px_-10px_rgba(47,174,128,0.8)]'
                                        : 'bg-white/80 text-lila-700 border-transparent hover:border-menta-200'
                                }`}
                            >
                                {size}
                            </button>
                        ))}
                    </div>
                </section>

                <section>
                    <SectionTitle number={4}>{t.stepMode}</SectionTitle>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        {[
                            { mode: 'written', icon: PenLine },
                            { mode: 'oral', icon: Mic },
                        ].map((option) => {
                            const { mode } = option;
                            const ModeIcon = option.icon;
                            return (
                            <OptionCard key={mode} selected={settings.mode === mode} onClick={() => onChange('mode', mode)} className="flex items-start gap-4">
                                <span className="w-12 h-12 shrink-0 rounded-2xl bg-gradient-to-br from-roz-100 to-lila-100 text-lila-600 flex items-center justify-center">
                                    <ModeIcon size={24} />
                                </span>
                                <span>
                                    <span className="block text-xl font-extrabold text-lila-900">{t.modes[mode].name}</span>
                                    <span className="block text-sm sm:text-base font-medium text-lila-700/80 mt-1">{t.modes[mode].desc}</span>
                                </span>
                            </OptionCard>
                            );
                        })}
                    </div>
                </section>

                <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                    <button type="button" className={`${primaryButton} sm:min-w-72 h-16 text-xl`} onClick={onStart} disabled={!ready}>
                        {ready ? (
                            <>
                                {t.start} <ArrowRight size={22} />
                            </>
                        ) : (
                            t.loading
                        )}
                    </button>
                    <button type="button" className={secondaryButton} onClick={onShare}>
                        <Share2 size={20} /> {t.share}
                    </button>
                </section>
                {copied === 'ok' && <p className="text-center text-menta-600 font-bold animate-mw-pop">{t.copied}</p>}
                {copied && copied !== 'ok' && (
                    <input readOnly value={copied} onFocus={(e) => e.target.select()} className="w-full max-w-xl mx-auto block px-4 py-3 rounded-xl border-2 border-lila-200 bg-white text-sm" />
                )}

                <div className="text-center pt-4">
                    <Signature t={t} />
                </div>
            </div>
        </div>
    );
}

// ---------------------------------------------------------------------------
// Ecranul de joc

function PlayScreen({ t, lang, round, index, answers, outcome, oralShown, streak, mood, message, xp, xpPop, activeInputRef, firstInputRef, nextButtonRef, onAnswer, onInsert, onCheck, onReveal, onOralReveal, onOralGrade, onNext, onQuit }) {
    const { level, mode } = round.settings;
    const item = round.items[index];
    const total = round.items.length;
    const done = round.results.length;
    const category = categoryById(round.settings.category);
    const isLast = index + 1 >= total;
    const locked = Boolean(outcome);
    const word = displayedForm(item);

    const inputProps = (name, first = false) => ({
        name,
        value: answers[name],
        disabled: locked,
        onChange: (e) => onAnswer(name, e.target.value),
        onFocus: (e) => {
            activeInputRef.current = e.target;
        },
        ref: first ? firstInputRef : undefined,
        autoComplete: 'off',
        autoCorrect: 'off',
        autoCapitalize: 'none',
        spellCheck: false,
        className: inputClass,
    });

    const submit = (e) => {
        e.preventDefault();
        if (outcome) onNext();
        else onCheck();
    };

    return (
        <div className="max-w-3xl mx-auto">
            <h1 className="sr-only">{t.title}</h1>

            {/* Bara de sus: ieșire, progres, XP, serie */}
            <div className="flex items-center gap-2 sm:gap-3 mb-5">
                <button
                    type="button"
                    onClick={onQuit}
                    className="w-11 h-11 shrink-0 rounded-2xl bg-white shadow-sm border border-lila-100 text-lila-600 flex items-center justify-center hover:bg-lila-50 transition"
                    aria-label={t.quit}
                    title={t.quit}
                >
                    <X size={20} strokeWidth={3} />
                </button>
                <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2 text-xs sm:text-sm font-bold text-lila-600 mb-1.5">
                        <span className="truncate">
                            {category.emoji} {category[lang] || category.RO} · {t.levels[level].name}
                        </span>
                        <span className="shrink-0">
                            {Math.min(index + 1, total)} / {total}
                        </span>
                    </div>
                    <div className="h-3.5 rounded-full bg-white shadow-inner overflow-hidden border border-lila-100">
                        <div
                            className="h-full rounded-full bg-gradient-to-r from-menta-300 via-lila-300 to-roz-300 transition-all duration-500"
                            style={{ width: `${(done / total) * 100}%` }}
                        />
                    </div>
                </div>
                <div className="relative shrink-0">
                    <span className="inline-flex items-center gap-1 h-11 px-3 rounded-2xl bg-galben-100 text-amber-700 text-sm sm:text-base font-extrabold">
                        <Zap size={16} className="fill-galben-300" /> {xp}
                    </span>
                    {xpPop && (
                        <span key={xpPop.id} className="absolute left-1/2 -translate-x-1/2 -top-2 text-menta-600 font-black text-base animate-mw-rise pointer-events-none whitespace-nowrap">
                            +{xpPop.points} XP
                        </span>
                    )}
                </div>
                <span
                    className={`shrink-0 inline-flex items-center gap-1 h-11 px-3 rounded-2xl text-sm sm:text-base font-extrabold ${streak >= 3 ? 'bg-roz-100 text-roz-600' : 'bg-white text-lila-400 border border-lila-100'}`}
                    title={t.bestStreak}
                >
                    <Flame size={16} className={streak >= 3 ? 'fill-roz-300' : ''} /> {streak}
                </span>
            </div>

            {/* Profesoara */}
            <div className="flex items-start gap-3 sm:gap-5 mb-5">
                <TeacherAvatar mood={mood} size="w-24 h-24 sm:w-32 sm:h-32" />
                <SpeechBubble message={message} className="flex-1 mt-1" />
            </div>

            {/* Cuvântul */}
            <form onSubmit={submit} className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-5 sm:p-8 shadow-[0_24px_50px_-30px_rgba(116,83,201,0.55)] border border-white">
                <div className="text-center mb-6">
                    <p className="text-xs sm:text-sm font-black uppercase tracking-[0.25em] text-roz-500 mb-2">{t.mystery}</p>
                    <div key={`${index}-${word}`} className="animate-mw-pop">
                        <p className="text-5xl sm:text-7xl font-black text-lila-900 tracking-tight break-words" lang="ro">
                            {word}
                        </p>
                    </div>
                    {canSpeak() && (
                        <button
                            type="button"
                            onClick={() => speak(word)}
                            className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-lila-50 text-lila-600 text-sm font-bold hover:bg-lila-100 transition"
                        >
                            <Volume2 size={16} /> {t.listen}
                        </button>
                    )}
                </div>

                {mode === 'written' ? (
                    <WrittenFields t={t} lang={lang} level={level} answers={answers} locked={locked} inputProps={inputProps} onAnswer={onAnswer} onInsert={onInsert} />
                ) : (
                    !oralShown && (
                        <div className="text-center">
                            <p className="text-lg font-bold text-lila-800 mb-1">{t.oralSay[level]}</p>
                            <p className="text-sm font-medium text-lila-500">{t.oralHint}</p>
                        </div>
                    )
                )}

                {/* Răspunsul: după verificare sau la „Arată răspunsul” */}
                {(outcome || oralShown) && (
                    <Feedback t={t} lang={lang} level={level} item={item} outcome={outcome} mode={mode} />
                )}

                {/* Butoane */}
                <div className="mt-6 flex flex-col-reverse sm:flex-row gap-3 justify-center">
                    {mode === 'written' && !outcome && (
                        <>
                            <button type="button" className={secondaryButton} onClick={onReveal}>
                                <Eye size={20} /> {t.reveal}
                            </button>
                            <button type="submit" className={`${primaryButton} sm:min-w-56`}>
                                <Check size={22} strokeWidth={3} /> {t.check}
                            </button>
                        </>
                    )}

                    {mode === 'oral' && !oralShown && (
                        <button type="button" className={`${primaryButton} sm:min-w-64`} onClick={onOralReveal}>
                            <Eye size={20} /> {t.reveal}
                        </button>
                    )}

                    {mode === 'oral' && oralShown && !outcome && (
                        <div className="w-full">
                            <p className="text-center font-extrabold text-lila-900 mb-3">{t.oralAsk}</p>
                            <div className="grid grid-cols-3 gap-2 sm:gap-3">
                                {[
                                    ['correct', 'from-menta-300 to-menta-500', Check],
                                    ['partial', 'from-galben-300 to-galben-500', null],
                                    ['wrong', 'from-roz-300 to-roz-500', X],
                                ].map(([status, colors, Icon], i) => (
                                    <button
                                        key={status}
                                        type="button"
                                        onClick={() => onOralGrade(status)}
                                        className={`flex flex-col items-center justify-center gap-1 min-h-20 px-2 rounded-2xl bg-gradient-to-br ${colors} text-white font-extrabold text-sm sm:text-lg shadow-md active:scale-95 transition`}
                                    >
                                        {Icon ? <Icon size={24} strokeWidth={3} /> : <span className="text-2xl leading-none">½</span>}
                                        <span className="leading-tight text-center">{t.status[status]}</span>
                                        <span className="hidden sm:block text-xs font-bold opacity-80">[{i + 1}]</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {outcome && mode === 'written' && (
                        <button type="submit" ref={nextButtonRef} className={`${primaryButton} sm:min-w-64`}>
                            {isLast ? t.seeResults : t.next} <ArrowRight size={22} />
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
}

function ChoiceButtons({ options, value, onChange, disabled }) {
    return (
        <div className={`grid gap-2 sm:gap-3 ${options.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    disabled={disabled}
                    aria-pressed={value === option.value}
                    onClick={() => onChange(option.value)}
                    className={`min-h-14 px-2 py-2 rounded-2xl border-2 font-extrabold text-base sm:text-lg transition active:scale-95 disabled:cursor-default ${
                        value === option.value
                            ? 'bg-lila-500 border-lila-500 text-white shadow-md'
                            : 'bg-white border-lila-100 text-lila-700 hover:border-lila-300'
                    }`}
                >
                    {option.label}
                    {option.sub ? <span className="block text-xs font-semibold opacity-75">{option.sub}</span> : null}
                </button>
            ))}
        </div>
    );
}

function WrittenFields({ t, lang, level, answers, locked, inputProps, onAnswer, onInsert }) {
    const sub = (labels) => (lang === 'HU' ? labels.HU : null);

    if (level === 'traducere') {
        return (
            <div className="space-y-3">
                <label className="block">
                    <span className="block text-base font-bold text-lila-800 mb-2">{t.writeTranslation}</span>
                    <input {...inputProps('hu', true)} lang="hu" placeholder={t.translationPlaceholder} />
                </label>
                {!locked && <DiacriticsBar language="hu" onInsert={onInsert} label={t.diacritics} />}
            </div>
        );
    }

    if (level === 'articol') {
        return (
            <div className="space-y-3">
                <p className="text-base font-bold text-lila-800">{t.writeArticle}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block">
                        <span className="block text-sm font-bold text-lila-500 mb-1.5">{t.singular}</span>
                        <input {...inputProps('art', true)} lang="ro" placeholder={t.artPlaceholder} />
                    </label>
                    <label className="block">
                        <span className="block text-sm font-bold text-lila-500 mb-1.5">{t.plural}</span>
                        <input {...inputProps('artPl')} lang="ro" placeholder={t.artPlPlaceholder} />
                    </label>
                </div>
                {!locked && <DiacriticsBar language="ro" onInsert={onInsert} label={t.diacritics} />}
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div>
                <p className="text-base font-bold text-lila-800 mb-2">{t.writeCounting}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input {...inputProps('one', true)} lang="ro" placeholder={t.onePlaceholder} aria-label="un / o" />
                    <input {...inputProps('two')} lang="ro" placeholder={t.twoPlaceholder} aria-label="doi / două" />
                </div>
                {!locked && <DiacriticsBar language="ro" onInsert={onInsert} label={t.diacritics} />}
            </div>
            <div>
                <p className="text-base font-bold text-lila-800 mb-2">{t.gender}</p>
                <ChoiceButtons
                    disabled={locked}
                    value={answers.gender}
                    onChange={(v) => onAnswer('gender', v)}
                    options={['m', 'f', 'n'].map((g) => ({ value: g, label: GENDER_LABEL[g].RO, sub: sub(GENDER_LABEL[g]) }))}
                />
            </div>
            <div>
                <p className="text-base font-bold text-lila-800 mb-2">{t.number}</p>
                <ChoiceButtons
                    disabled={locked}
                    value={answers.number}
                    onChange={(v) => onAnswer('number', v)}
                    options={['sg', 'pl'].map((n) => ({ value: n, label: NUMBER_LABEL[n].RO, sub: sub(NUMBER_LABEL[n]) }))}
                />
            </div>
        </div>
    );
}

function Feedback({ t, lang, level, item, outcome, mode }) {
    const rows = answerRows(level, item, t, lang);
    const status = outcome ? outcome.status : null;
    const style = STATUS_STYLE[status] || STATUS_STYLE.revealed;
    const partsByKey = Object.fromEntries(((outcome && outcome.parts) || []).map((p) => [p.key, p]));
    const showGiven = mode === 'written' && outcome && outcome.answers;
    const sameForm = level === 'gen' && pluralForms(item.word).includes(item.word.ro);
    const hints = Object.values(partsByKey)
        .map((p) => p.hint)
        .filter(Boolean)
        .map((hint) => (hint === 'diacritics' && level === 'traducere' ? t.hints.diacriticsHu : t.hints[hint]));

    return (
        <div className={`mt-6 rounded-3xl border-2 p-4 sm:p-5 animate-mw-pop ${style.box}`}>
            <div className="flex items-center justify-between gap-3 mb-3">
                <p className={`flex items-center gap-2 text-lg sm:text-xl font-black ${style.text}`}>
                    {status ? <StatusIcon status={status} /> : <Eye size={22} />}
                    {status ? t.status[status] : t.correctAnswer}
                </p>
                {outcome && outcome.points > 0 && <span className="text-sm font-black text-menta-600">+{outcome.points} XP</span>}
            </div>

            <ul className="space-y-2">
                {rows.map((row) => {
                    const part = partsByKey[row.key];
                    const given = showGiven ? givenText(row.key, outcome.answers, lang) : '';
                    const ok = part ? part.score === 1 : null;
                    return (
                        <li key={row.key} className="bg-white/80 rounded-2xl px-4 py-3">
                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                <span className="text-xs font-black uppercase tracking-wider text-lila-400 min-w-24">{row.label}</span>
                                <span className="text-lg sm:text-xl font-extrabold text-lila-900" lang={row.key === 'hu' ? 'hu' : 'ro'}>
                                    {row.correct}
                                </span>
                                {part && (
                                    <span className={`ml-auto text-sm font-black ${ok ? 'text-menta-600' : part.score ? 'text-amber-600' : 'text-roz-600'}`}>
                                        {ok ? '✓' : part.score ? '½' : '✗'}
                                    </span>
                                )}
                            </div>
                            {row.alt && row.alt.length > 0 && (
                                <p className="text-sm text-lila-500 mt-0.5">
                                    {t.alsoAccepted} {row.alt.join(', ')}
                                </p>
                            )}
                            {showGiven && part && !ok && (
                                <p className="text-sm text-lila-500 mt-0.5">
                                    {t.yourAnswer}: <span className="font-bold line-through decoration-roz-300">{given || t.noAnswer}</span>
                                </p>
                            )}
                        </li>
                    );
                })}
            </ul>

            {sameForm && <p className="mt-3 text-sm font-semibold text-lila-600">{t.sameForm}</p>}
            {hints.map((hint) => (
                <p key={hint} className="mt-2 text-sm font-semibold text-amber-700">
                    💡 {hint}
                </p>
            ))}
        </div>
    );
}

// ---------------------------------------------------------------------------
// Rezultatele

function ResultsScreen({ t, lang, round, info, bestStreak, mood, message, onlyMistakes, setOnlyMistakes, onPlayAgain, onMistakes, onSetup }) {
    const { results, settings } = round;
    const counts = {
        correct: results.filter((r) => r.status === 'correct').length,
        partial: results.filter((r) => r.status === 'partial').length,
        wrong: results.filter((r) => r.status === 'wrong' || r.status === 'revealed').length,
    };
    const xpEarned = results.reduce((sum, r) => sum + r.points, 0);
    const mistakes = counts.partial + counts.wrong;
    const shown = onlyMistakes ? results.filter((r) => r.status !== 'correct') : results;
    const category = categoryById(settings.category);

    return (
        <div className="max-w-3xl mx-auto">
            <section className="bg-white rounded-[2rem] sm:rounded-[2.5rem] p-6 sm:p-10 shadow-[0_24px_50px_-30px_rgba(116,83,201,0.55)] text-center">
                <p className="text-xs sm:text-sm font-black uppercase tracking-[0.2em] text-roz-500 mb-1">
                    {category.emoji} {category[lang] || category.RO} · {t.levels[settings.level].name}
                </p>
                <h1 className="text-3xl sm:text-5xl font-black text-lila-900 tracking-tight mb-5">{t.resultsTitle}</h1>

                <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-left mb-6">
                    <TeacherAvatar mood={mood} size="w-32 h-32 sm:w-44 sm:h-44" />
                    <SpeechBubble message={message} className="flex-1" />
                </div>

                <StarRow stars={info.stars} size={48} className="mb-3" />
                <p className="text-5xl sm:text-6xl font-black bg-gradient-to-r from-lila-500 to-roz-500 bg-clip-text text-transparent">
                    {t.percentCorrect(info.percent)}
                </p>
                {info.record && <p className="mt-2 inline-block px-4 py-1 rounded-full bg-galben-100 text-amber-700 font-black animate-mw-pop">🏆 {t.newRecord}</p>}

                <div className="grid grid-cols-3 gap-2 sm:gap-4 mt-6">
                    {[
                        ['correct', 'bg-menta-50 text-menta-700'],
                        ['partial', 'bg-galben-100/70 text-amber-700'],
                        ['wrong', 'bg-roz-50 text-roz-600'],
                    ].map(([key, colors]) => (
                        <div key={key} className={`rounded-2xl py-3 sm:py-4 ${colors}`}>
                            <p className="text-3xl sm:text-4xl font-black">{counts[key]}</p>
                            <p className="text-xs sm:text-sm font-bold">{t.counts[key]}</p>
                        </div>
                    ))}
                </div>

                <div className="flex flex-wrap justify-center gap-2 sm:gap-3 mt-4">
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-galben-100 text-amber-700 font-extrabold">
                        <Zap size={16} className="fill-galben-300" /> +{xpEarned} {t.xpEarned}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-roz-50 text-roz-600 font-extrabold">
                        <Flame size={16} /> {bestStreak} · {t.bestStreak}
                    </span>
                </div>

                <div className="mt-7 flex flex-col sm:flex-row flex-wrap justify-center gap-3">
                    <button type="button" className={primaryButton} onClick={onPlayAgain}>
                        <RotateCcw size={20} /> {t.playAgain}
                    </button>
                    {mistakes > 0 && (
                        <button type="button" className={secondaryButton} onClick={onMistakes}>
                            <Flame size={20} /> {t.practiceMistakes(mistakes)}
                        </button>
                    )}
                    <button type="button" className={secondaryButton} onClick={onSetup}>
                        <SlidersHorizontal size={20} /> {t.changeSettings}
                    </button>
                </div>
            </section>

            <section className="mt-6 bg-white/80 rounded-[2rem] p-5 sm:p-7 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 className="text-xl sm:text-2xl font-black text-lila-900">{t.reviewTitle}</h2>
                    {mistakes > 0 && (
                        <div className="flex rounded-full bg-lila-50 p-1 text-sm font-bold">
                            {[
                                [false, t.allWords],
                                [true, t.onlyMistakes],
                            ].map(([value, label]) => (
                                <button
                                    key={label}
                                    type="button"
                                    aria-pressed={onlyMistakes === value}
                                    onClick={() => setOnlyMistakes(value)}
                                    className={`px-3 py-1.5 rounded-full transition ${onlyMistakes === value ? 'bg-white text-lila-700 shadow-sm' : 'text-lila-400'}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <ul className="divide-y divide-lila-100">
                    {shown.map((r, i) => (
                        <li key={`${r.item.word.ro}-${i}`} className="flex items-start gap-3 py-3">
                            <StatusIcon status={r.status} />
                            <div className="min-w-0">
                                <p className="text-lg font-extrabold text-lila-900" lang="ro">
                                    {displayedForm(r.item)}
                                    <span className="ml-2 text-base font-semibold text-lila-500">{summary(settings.level, r.item.word)}</span>
                                </p>
                                {settings.mode === 'written' && r.status !== 'correct' && hasAnyAnswer(r.answers) && (
                                    <p className="text-sm text-lila-500">
                                        {t.yourAnswer}: <span className="font-semibold">{givenSummary(settings.level, r.answers, lang)}</span>
                                    </p>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            <div className="text-center pt-6">
                <Signature t={t} />
            </div>
        </div>
    );
}
