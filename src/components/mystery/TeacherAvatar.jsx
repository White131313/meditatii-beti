import React, { useState } from 'react';

/**
 * Profesoara virtuală din „Cuvântul misterios”: avatarul Beatricei, cu o reacție pentru fiecare moment.
 *
 * Expresii (`mood`):
 *   welcome   – salută (la început)
 *   idle      – ascultă întrebarea
 *   happy     – se bucură (răspuns corect)
 *   encourage – încurajează (răspuns greșit sau parțial)
 *   thinking  – arată răspunsul
 *   results   – prezintă rezultatele
 *
 * Imaginile stau în public/cuvantul-misterios/. Dacă există o variantă separată pentru o expresie,
 * adaug-o în MOOD_IMAGES; altfel se folosește AVATAR_SRC, iar expresia vine din animație și insignă.
 */
const AVATAR_SRC = '/cuvantul-misterios/beatrice.webp';
const MOOD_IMAGES = {
    // happy: '/cuvantul-misterios/beatrice-bravo.webp',
};

// tilt = înclinarea capului (grade): spre elev când îl încurajează, gânditoare când arată răspunsul.
const MOOD_STYLE = {
    welcome: { motion: 'animate-mw-float', badge: '👋', tilt: 0 },
    idle: { motion: 'animate-mw-float', badge: null, tilt: 0 },
    happy: { motion: 'animate-bounce-short', badge: '⭐', tilt: 0 },
    encourage: { motion: 'animate-mw-float', badge: '💗', tilt: -5 },
    thinking: { motion: 'animate-mw-float', badge: '💡', tilt: 4 },
    results: { motion: 'animate-mw-float', badge: '🏆', tilt: 0 },
};

function Sparkles() {
    const spots = [
        ['-6%', '8%', '#ffd866', 0],
        ['88%', '2%', '#c6b4fb', 0.3],
        ['94%', '62%', '#f9a6c4', 0.6],
        ['-4%', '70%', '#84dab7', 0.9],
    ];
    return spots.map(([left, top, color, delay]) => (
        <svg
            key={`${left}${top}`}
            viewBox="-10 -10 20 20"
            className="absolute w-[16%] h-[16%] animate-mw-twinkle"
            style={{ left, top, animationDelay: `${delay}s` }}
            aria-hidden="true"
        >
            <path d="M0 -10 Q 1.8 -1.8 10 0 Q 1.8 1.8 0 10 Q -1.8 1.8 -10 0 Q -1.8 -1.8 0 -10 Z" fill={color} />
        </svg>
    ));
}

/**
 * @param {{ mood?: string, size?: string, className?: string, label?: string }} props
 *   size: clase Tailwind de lățime/înălțime (ex. 'w-32 h-32').
 */
export default function TeacherAvatar({ mood = 'idle', size = 'w-32 h-32', className = '', label = 'Beatrice, profesoara ta' }) {
    const [failed, setFailed] = useState(false);
    const style = MOOD_STYLE[mood] || MOOD_STYLE.idle;
    const src = MOOD_IMAGES[mood] || AVATAR_SRC;
    const celebrating = mood === 'happy' || mood === 'results';

    return (
        <div className={`relative shrink-0 ${size} ${className}`} role="img" aria-label={label}>
            <div className="absolute inset-[7%] rounded-full bg-gradient-to-br from-lila-100 via-roz-100 to-menta-100 shadow-[0_14px_34px_-16px_rgba(116,83,201,0.55)]" />
            <div className="relative w-full h-full transition-transform duration-500" style={{ transform: `rotate(${style.tilt}deg)`, transformOrigin: '50% 95%' }}>
                <div key={mood} className={`w-full h-full ${style.motion}`} style={{ transformOrigin: '50% 90%' }}>
                    {failed ? (
                        <div className="w-full h-full rounded-full border-4 border-white flex items-center justify-center bg-gradient-to-br from-lila-300 to-roz-300">
                            <span className="font-montserrat font-black text-white text-[2.4em] leading-none">B</span>
                        </div>
                    ) : (
                        <img
                            src={src}
                            alt=""
                            width="512"
                            height="512"
                            draggable="false"
                            onError={() => setFailed(true)}
                            className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(93,64,166,0.25)]"
                        />
                    )}
                </div>
            </div>
            {celebrating && <Sparkles />}
            {style.badge && (
                <span
                    key={`badge-${mood}`}
                    className={`absolute -right-1 -bottom-1 w-[34%] h-[34%] min-w-7 min-h-7 rounded-full bg-white shadow-md border-2 border-lila-100 flex items-center justify-center text-[clamp(0.9rem,2.2vw,1.5rem)] ${mood === 'welcome' ? 'animate-mw-wave' : 'animate-mw-pop'}`}
                    aria-hidden="true"
                >
                    {style.badge}
                </span>
            )}
        </div>
    );
}
