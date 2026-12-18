import React from 'react';
import { Star } from 'lucide-react';

/** Balonul de vorbire al profesoarei: româna mare, maghiara dedesubt. */
export function SpeechBubble({ message, side = 'left', className = '' }) {
    if (!message) return null;
    return (
        <div
            key={message.ro}
            className={`relative bg-white rounded-3xl px-4 py-3 sm:px-5 sm:py-4 shadow-[0_10px_30px_-14px_rgba(116,83,201,0.35)] border border-lila-100 animate-mw-pop ${className}`}
        >
            <span
                className={`absolute top-6 w-4 h-4 bg-white border-lila-100 rotate-45 ${
                    side === 'left' ? '-left-2 border-l border-b' : '-right-2 border-r border-t'
                }`}
                aria-hidden="true"
            />
            <p className="relative text-base sm:text-lg font-bold text-lila-900 leading-snug">{message.ro}</p>
            <p className="relative text-sm sm:text-base text-lila-600/80 italic mt-1 leading-snug" lang="hu">
                {message.hu}
            </p>
        </div>
    );
}

export function StarRow({ stars, size = 36, className = '' }) {
    return (
        <div className={`flex items-center justify-center gap-2 ${className}`}>
            {[1, 2, 3].map((n) => (
                <Star
                    key={n}
                    size={size}
                    strokeWidth={2}
                    className={`${n <= stars ? 'text-galben-500 fill-galben-300 animate-mw-pop' : 'text-lila-200 fill-lila-50'} ${n === 2 ? '-translate-y-2' : ''}`}
                    style={{ animationDelay: `${n * 0.18}s` }}
                />
            ))}
        </div>
    );
}

const RO_LETTERS = ['ă', 'â', 'î', 'ș', 'ț'];
const HU_LETTERS = ['á', 'é', 'í', 'ó', 'ö', 'ő', 'ú', 'ü', 'ű'];

/** Butoane pentru literele cu diacritice (pe telefon sunt greu de găsit). Nu iau focusul din câmp. */
export function DiacriticsBar({ language = 'ro', onInsert, label }) {
    const letters = language === 'hu' ? HU_LETTERS : RO_LETTERS;
    return (
        <div className="flex flex-wrap items-center justify-center gap-1.5" aria-label={label}>
            {letters.map((letter) => (
                <button
                    key={letter}
                    type="button"
                    tabIndex={-1}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onInsert(letter)}
                    className="min-w-10 h-10 px-2 rounded-xl bg-white border-2 border-lila-100 text-lg font-bold text-lila-700 hover:bg-lila-50 hover:border-lila-300 active:scale-95 transition"
                >
                    {letter}
                </button>
            ))}
        </div>
    );
}

/** Card de opțiune (categorie, nivel, mod de răspuns) cu stare selectată. */
export function OptionCard({ selected, onClick, children, className = '' }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selected}
            className={`text-left rounded-3xl border-2 p-4 sm:p-5 transition-all duration-200 active:scale-[0.98] ${
                selected
                    ? 'bg-white border-lila-400 shadow-[0_12px_28px_-14px_rgba(116,83,201,0.55)] ring-4 ring-lila-100'
                    : 'bg-white/70 border-transparent hover:bg-white hover:border-lila-200 shadow-sm'
            } ${className}`}
        >
            {children}
        </button>
    );
}

export function SectionTitle({ number, children }) {
    return (
        <h2 className="flex items-center gap-3 text-lg sm:text-xl font-extrabold text-lila-900 mb-3">
            <span className="w-8 h-8 rounded-full bg-gradient-to-br from-lila-300 to-roz-300 text-white text-sm font-black flex items-center justify-center shadow-sm">
                {number}
            </span>
            {children}
        </h2>
    );
}
