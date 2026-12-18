#!/usr/bin/env node
// Verifică lista de substantive a jocului „Cuvântul misterios” (src/data/cuvantulMisterios.js).
//
//   node scripts/verifica-cuvinte.mjs            → lista din joc
//   node scripts/verifica-cuvinte.mjs a.json ... → fișiere JSON (array de substantive), ex. la adăugări
//
// ERORI = trebuie reparate (câmpuri lipsă, repetiții, ş/ţ cu sedilă, număr greșit de cuvinte).
// ATENȚIONĂRI = regula generală de articulare dă altă formă; nu e neapărat greșit (excepții reale:
// „tată – tatăl”), dar merită verificat de profesor.

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const PER_CATEGORY = 500;

/** Forma articulată la singular prezisă de regula generală. */
export function predictArt(ro, g) {
    if (g === 'f') {
        if (ro.endsWith('ă')) return ro.slice(0, -1) + 'a';
        if (ro.endsWith('ie')) return ro.slice(0, -1) + 'a'; // familie → familia, baie → baia
        if (ro.endsWith('e')) return ro + 'a'; // carte → cartea, idee → ideea
        if (ro.endsWith('a') || ro.endsWith('i')) return ro + 'ua'; // stea → steaua, zi → ziua
        return null;
    }
    if (ro.endsWith('u')) return ro + 'l'; // lucru → lucrul, ou → oul
    if (ro.endsWith('e')) return ro + 'le'; // frate → fratele, nume → numele
    if (ro.endsWith('ă')) return ro + 'l'; // tată → tatăl
    return ro + 'ul'; // pom → pomul, taxi → taxiul
}

/** Forma articulată la plural prezisă de regula generală. */
export function predictArtPl(pl, g) {
    if (g === 'm') return pl.endsWith('i') ? pl + 'i' : null; // pomi → pomii
    if (pl.endsWith('i') || pl.endsWith('e') || pl.endsWith('ă')) return pl + 'le'; // cărți → cărțile, ouă → ouăle
    return null;
}

function checkList(list, label, seen, report) {
    list.forEach((w, i) => {
        const where = `${label}#${i} „${w && w.ro}”`;
        const err = (msg) => report.error(`${where}: ${msg}`);
        const warn = (msg) => report.warn(`${where}: ${msg}`);

        for (const key of ['ro', 'g', 'pl', 'art', 'artPl']) {
            if (typeof w[key] !== 'string' || !w[key].trim()) err(`lipsește „${key}”`);
        }
        if (!Array.isArray(w.hu) || !w.hu.length || w.hu.some((h) => typeof h !== 'string' || !h.trim())) {
            err('„hu” trebuie să fie un array nevid de texte');
        }
        if (typeof w.ro !== 'string') return;

        if (/[şţŞŢ]/.test(JSON.stringify(w))) err('folosește ș/ț cu virgulă (nu ş/ţ cu sedilă)');
        if (!['m', 'f', 'n'].includes(w.g)) err(`gen invalid „${w.g}” (m/f/n)`);
        for (const key of ['ro', 'pl', 'art', 'artPl']) {
            const v = w[key];
            if (typeof v !== 'string') continue;
            if (v !== v.trim() || /\s/.test(v)) err(`„${key}” trebuie să fie un singur cuvânt: „${v}”`);
            if (v !== v.toLowerCase()) err(`„${key}” trebuie scris cu literă mică: „${v}”`);
        }
        (w.hu || []).forEach((h) => {
            if (typeof h === 'string' && h !== h.trim()) err(`„hu” are spații la capete: „${h}”`);
            if (typeof h === 'string' && /^(a|az|egy) /i.test(h)) err(`„hu” fără articol: „${h}”`);
        });

        const key = w.ro.toLowerCase();
        if (seen.has(key)) err(`cuvânt repetat (apare și în ${seen.get(key)})`);
        else seen.set(key, `${label}#${i}`);

        if (['m', 'f', 'n'].includes(w.g)) {
            const pa = predictArt(w.ro, w.g);
            if (pa && w.art !== pa) warn(`articulat sg „${w.art}”, regula dă „${pa}”`);
            const ppl = predictArtPl(w.pl || '', w.g);
            if (ppl && w.artPl !== ppl) warn(`articulat pl „${w.artPl}”, regula dă „${ppl}”`);
            if (!ppl) warn(`plural „${w.pl}” neobișnuit pentru genul ${w.g}`);
        }

        if (w.alt) {
            for (const [k, arr] of Object.entries(w.alt)) {
                if (!['pl', 'artPl', 'art'].includes(k)) err(`„alt.${k}” nu e permis`);
                if (!Array.isArray(arr) || !arr.length) err(`„alt.${k}” trebuie să fie array nevid`);
            }
            if (w.alt.pl && (!w.alt.artPl || w.alt.artPl.length !== w.alt.pl.length)) {
                err('fiecare „alt.pl” are nevoie de „alt.artPl” corespunzător');
            }
        }
    });
}

async function main() {
    const files = process.argv.slice(2);
    const report = { errors: 0, warnings: 0 };
    report.error = (msg) => {
        console.log(`EROARE ${msg}`);
        report.errors += 1;
    };
    report.warn = (msg) => {
        console.log(`ATENȚIE ${msg}`);
        report.warnings += 1;
    };
    const seen = new Map();

    if (files.length) {
        for (const file of files) {
            const list = JSON.parse(readFileSync(file, 'utf8'));
            checkList(list, file, seen, report);
            console.log(`${file}: ${list.length} substantive`);
        }
    } else {
        const url = pathToFileURL(resolve(import.meta.dirname, '../src/data/cuvantulMisterios.js')).href;
        const { WORDS } = await import(url);
        const collator = new Intl.Collator('ro');
        for (const [category, list] of Object.entries(WORDS)) {
            checkList(list, category, seen, report);
            if (list.length !== PER_CATEGORY) report.error(`${category}: ${list.length} substantive (trebuie ${PER_CATEGORY})`);
            for (let i = 1; i < list.length; i += 1) {
                if (collator.compare(list[i - 1].ro, list[i].ro) > 0) {
                    report.error(`${category}: „${list[i].ro}” nu e în ordine alfabetică (după „${list[i - 1].ro}”)`);
                    break;
                }
            }
            console.log(`${category}: ${list.length} substantive`);
        }
    }

    console.log(`\nTotal: ${seen.size} unice, ${report.errors} erori, ${report.warnings} atenționări.`);
    process.exit(report.errors ? 1 : 0);
}

main();
