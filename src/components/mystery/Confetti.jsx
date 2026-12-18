import React, { useMemo } from 'react';

const COLORS = ['#c6b4fb', '#f9a6c4', '#84dab7', '#ffd866', '#a98cf2', '#ffc8db'];

/** Generator pseudo-aleator determinist (mulberry32): aceeași ploaie pentru același `burst`. */
function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let x = a;
        x = Math.imul(x ^ (x >>> 15), x | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}

/** Confetti din CSS (fără canvas); `burst` schimbat = o nouă ploaie. Respectă „reduce motion”. */
export default function Confetti({ burst = 0, count = 90 }) {
    const pieces = useMemo(() => {
        const random = seeded(burst * 7919 + count);
        return Array.from({ length: count }, (_, i) => ({
            id: `${burst}-${i}`,
            left: random() * 100,
            size: 6 + random() * 8,
            color: COLORS[i % COLORS.length],
            round: random() > 0.6,
            delay: random() * 0.8,
            duration: 2.4 + random() * 1.8,
            drift: (random() - 0.5) * 240,
            spin: (random() > 0.5 ? 1 : -1) * (360 + random() * 540),
        }));
    }, [burst, count]);

    if (!burst) return null;

    return (
        <div className="pointer-events-none fixed inset-0 z-[120] overflow-hidden" aria-hidden="true">
            {pieces.map((p) => (
                <span
                    key={p.id}
                    className="mw-confetti-piece absolute top-0 block"
                    style={{
                        left: `${p.left}%`,
                        width: p.size,
                        height: p.round ? p.size : p.size * 0.45,
                        background: p.color,
                        borderRadius: p.round ? '999px' : '2px',
                        '--mw-delay': `${p.delay}s`,
                        '--mw-duration': `${p.duration}s`,
                        '--mw-drift': `${p.drift}px`,
                        '--mw-spin': `${p.spin}deg`,
                    }}
                />
            ))}
        </div>
    );
}
