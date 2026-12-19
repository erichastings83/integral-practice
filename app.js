function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function ibpTable(uTex, duTex, dvTex, vTex, label = '') {
    const heading = label ? `<div class="ibp-table-label">${label}</div>` : '';
    return `${heading}<table class="ibp-table"><tr><td><span class="ibp-role">u =</span> $ ${uTex} $</td><td><span class="ibp-role">dv =</span> $ ${dvTex} $</td></tr><tr><td><span class="ibp-role">du =</span> $ ${duTex} $ <span class="ibp-dir">(&darr; diff)</span></td><td><span class="ibp-role">v =</span> $ ${vTex} $ <span class="ibp-dir">(&darr; int)</span></td></tr></table>`;
}

function getStoredInt(key, defaultVal) {
    try {
        let v = parseInt(localStorage.getItem(key) || defaultVal, 10);
        return isNaN(v) ? parseInt(defaultVal, 10) : v;
    } catch (e) {
        return parseInt(defaultVal, 10);
    }
}

function safeSetItem(key, val) {
    try { localStorage.setItem(key, val); } catch (e) { }
}

const state = {
    rules: { basic: true, usub: true, parts: true, definite: false, combined: false },
    modeRules: {
        practice: { basic: true, usub: true, parts: true, definite: false, combined: false },
        quiz: { basic: true, usub: true, parts: true, definite: false, combined: false },
        career: { basic: true, usub: false, parts: false, definite: false, combined: false },
        timeAttack: { basic: true, usub: true, parts: true, definite: false, combined: false },
        ruleIdentification: { basic: true, usub: true, parts: true, definite: false, combined: false }
    },
    difficulty: 'easy',
    mode: 'practice',
    gameOver: false,
    timeUp: false,
    timeAttackReady: false,
    roundMaxStreak: 0,
    missedProblems: [],
    recentTex: [],
    recentShapes: [],
    timeLeft: 0,
    deadline: 0,
    practiceTimeLimit: 0,
    timerActive: false,
    timerError: '',
    ruleError: '',
    pendingSettingsNote: '',
    problem: null,
    score: 0,
    streak: 0,
    attemptsOnCurrent: 0,
    firstAttemptCorrect: 0,
    totalSolved: 0,
    scoredCurrentProblem: false,
    highScore: getStoredInt('int_highScore', '0'),
    maxStreak: getStoredInt('int_maxStreak', '0'),
    taHighScore: getStoredInt('int_taHighScore', '0'),
    modeHighScores: {
        practice: getStoredInt('int_highScore', '0'),
        quiz: getStoredInt('int_quizHighScore', '0'),
        career: getStoredInt('int_careerHighScore', '0'),
        timeAttack: getStoredInt('int_taHighScore', '0'),
        ruleIdentification: getStoredInt('int_tidHighScore', '0')
    },
    xp: getStoredInt('int_xp', '0'),
    level: getStoredInt('int_level', '1'),
    feedbackText: '',
    feedbackClass: '',
    waitingForNext: false,
    solutionRevealed: false,
    hintsRevealed: 0,
    prevHintsRevealed: 0,
    stepsRevealed: 0,
    prevStepsRevealed: 0,
    problemAnimate: false,
    warnedLowTime: false,
    focusTarget: null,
    selectedRule: null,
    selectedQuizOption: null,
    currentInput: '',
    lastSubmitTime: 0
};

const RULE_REQS = { basic: 1, usub: 2, parts: 4, definite: 5, combined: 7 };
const RULE_LABELS = {
    basic: 'Basic Integrals',
    usub: 'U-Substitution',
    parts: 'Integration by Parts',
    definite: 'Definite Integrals',
    combined: 'Combined Techniques'
};
const APP_VERSION = '1.1';
const TA_START_SECONDS = 60;
const TIME_ATTACK_BONUS = {
    'easy': 30,
    'medium': 45,
    'hard': 60,
    'very hard': 75
};
const TECHNIQUE_ID_KEYS = ['usub', 'parts', 'combined', 'basic'];
const TECHNIQUE_ID_LABELS = {
    usub: 'U-Substitution',
    parts: 'Integration by Parts',
    combined: 'Combination of Techniques',
    basic: 'Basic Integration Rules'
};
const MODE_DESCRIPTIONS = {
    practice: 'Untimed free play with hints, step-by-step solutions, and optional personal countdown.',
    quiz: 'Choose from 4 expressions or "None of the above".',
    career: 'Earn XP and level up to unlock advanced techniques and difficulties.',
    timeAttack: `Start with ${TA_START_SECONDS}s, earn bonus time per correct answer, and review misses at the end.`,
    ruleIdentification: 'Identify the most appropriate or efficient integration technique.'
};
const TECHNIQUE_EXPLANATIONS = {
    basic: 'Basic Integrals: Each term can be integrated directly using elementary antiderivative rules (constant, power, exponential, trig, or 1/x) after simple algebra.',
    usub: 'U-Substitution: The integrand contains a composite (nested) function together with a factor proportional to the derivative of its inner function.',
    parts: 'Integration by Parts: Used when the integrand is a product of two distinct function families that U-Substitution does not cancel, or a lone logarithm/inverse trig function with no elementary antiderivative.',
    combined: 'Combined Techniques: This integral requires both U-Substitution and Integration by Parts (either nested inside each other or applied to separate terms in a sum).'
};

function getXpForLevel(lvl) {
    return lvl * 100;
}

function getActiveModeHighScore() {
    if (state.mode === 'timeAttack') return state.taHighScore;
    if (state.mode === 'practice') return state.highScore;
    return (state.modeHighScores && state.modeHighScores[state.mode]) || 0;
}

function saveStats() {
    if (state.mode === 'timeAttack') {
        if (state.score > state.taHighScore) state.taHighScore = state.score;
        state.modeHighScores.timeAttack = state.taHighScore;
    } else if (state.mode === 'practice') {
        if (state.score > state.highScore) state.highScore = state.score;
        state.modeHighScores.practice = state.highScore;
    } else {
        if (state.score > (state.modeHighScores[state.mode] || 0)) {
            state.modeHighScores[state.mode] = state.score;
        }
        if (state.score > state.highScore) state.highScore = state.score;
    }
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;

    safeSetItem('int_highScore', state.highScore);
    safeSetItem('int_taHighScore', state.taHighScore);
    safeSetItem('int_quizHighScore', state.modeHighScores.quiz);
    safeSetItem('int_careerHighScore', state.modeHighScores.career);
    safeSetItem('int_tidHighScore', state.modeHighScores.ruleIdentification);
    safeSetItem('int_maxStreak', state.maxStreak);
    safeSetItem('int_xp', state.xp);
    safeSetItem('int_level', state.level);
}

const VALID_MODES = ['practice', 'quiz', 'career', 'timeAttack', 'ruleIdentification'];
const VALID_DIFFS = ['easy', 'medium', 'hard', 'very hard'];
const VALID_RULES = ['basic', 'usub', 'parts', 'definite', 'combined'];

function saveSettings() {
    try {
        safeSetItem('int_settings_v1', JSON.stringify({
            mode: state.mode,
            difficulty: state.difficulty,
            modeRules: state.modeRules
        }));
    } catch (e) {}
}

function loadSettings() {
    try {
        const raw = localStorage.getItem('int_settings_v1');
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return;
        if (VALID_MODES.includes(parsed.mode)) state.mode = parsed.mode;
        if (VALID_DIFFS.includes(parsed.difficulty)) state.difficulty = parsed.difficulty;
        if (parsed.modeRules && typeof parsed.modeRules === 'object') {
            for (const m of VALID_MODES) {
                const mr = parsed.modeRules[m];
                if (mr && typeof mr === 'object') {
                    const cleaned = {};
                    for (const r of VALID_RULES) {
                        cleaned[r] = typeof mr[r] === 'boolean' ? mr[r] : state.modeRules[m][r];
                    }
                    if (m === 'ruleIdentification') cleaned.definite = false;
                    if (m === 'career') {
                        for (const r of VALID_RULES) {
                            if (state.level < (RULE_REQS[r] || 1)) cleaned[r] = false;
                        }
                    }
                    if (!Object.values(cleaned).some(Boolean)) cleaned.basic = true;
                    state.modeRules[m] = cleaned;
                }
            }
        }
        state.rules = { ...state.modeRules[state.mode] };
        if (state.mode === 'career') {
            const diffReqs = { easy: 1, medium: 3, hard: 5, 'very hard': 8 };
            if (state.level < (diffReqs[state.difficulty] || 1)) state.difficulty = 'easy';
        }
    } catch (e) {
        // Ignore corrupted saved settings and keep safe defaults
    }
}

let timerIntervalId = null;

// Seedable PRNG (Mulberry32) for reproducible problem generation in tests/debugging
let prngFn = Math.random;
window.setSeed = function (seed) {
    if (seed === null || seed === undefined) {
        prngFn = Math.random;
        return;
    }
    let a = (Number(seed) >>> 0) || 1;
    prngFn = function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

// Math & Fraction Utilities
const rnd = (min, max) => Math.floor(prngFn() * (max - min + 1)) + min;
const rnz = (min, max) => {
    let v = rnd(min, max);
    let attempts = 0;
    while (v === 0 && attempts++ < 100) v = rnd(min, max);
    return v;
};
const abs = Math.abs;
const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);

function frac(n, d = 1) {
    if (n === 0) return { n: 0, d: 1 };
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(abs(n), abs(d));
    return { n: n / g, d: d / g };
}

function fracAdd(a, b) { return frac(a.n * b.d + b.n * a.d, a.d * b.d); }
function fracMul(a, b) { return frac(a.n * b.n, a.d * b.d); }
function fracDiv(a, b) { return frac(a.n * b.d, a.d * b.n); }

function fracToTex(f) {
    if (f.n === 0) return '0';
    if (f.d === 1) return `${f.n}`;
    const sign = f.n < 0 ? '-' : '';
    return `${sign}\\frac{${abs(f.n)}}{${f.d}}`;
}

function fracToExpr(f) {
    if (f.n === 0) return '0';
    if (f.d === 1) return `${f.n}`;
    return `(${f.n}/${f.d})`;
}

// Simplifies integer fractions in LaTeX such as \frac{5}{5} -> 1, \frac{4}{6} -> \frac{2}{3}, \frac{3}{6x} -> \frac{1}{2x}
function simplifyLatexFractions(tex) {
    if (!tex) return tex;
    // Pure integer \frac{a}{b}
    let s = tex.replace(/\\frac\{(-?\d+)\}\{(-?\d+)\}/g, (match, aStr, bStr) => {
        const a = parseInt(aStr, 10), b = parseInt(bStr, 10);
        if (b === 0) return match;
        const f = frac(a, b);
        return fracToTex(f);
    });
    // Integer numerator & denominator with trailing symbolic factor \frac{a}{b...}
    s = s.replace(/\\frac\{(-?\d+)\}\{(\d+)([a-zA-Z\\(][^{}]*)\}/g, (match, aStr, bStr, rest) => {
        const a = parseInt(aStr, 10), b = parseInt(bStr, 10);
        if (b === 0) return match;
        const g = gcd(abs(a), abs(b));
        if (g <= 1) return match;
        const na = a / g, nb = b / g;
        return `\\frac{${na}}{${nb === 1 ? '' : nb}${rest}}`;
    });
    return s;
}

// Formats coeff * bodyTex, returning { sign: '+'|'-', body: '...' }
function fmtTermTex(f, bodyTex = '') {
    if (f.n === 0) return null;
    const sign = f.n < 0 ? '-' : '+';
    const af = frac(abs(f.n), f.d);
    let body = '';
    if (!bodyTex) {
        body = fracToTex(af);
    } else if (af.n === 1 && af.d === 1) {
        body = bodyTex;
    } else if (af.d === 1) {
        body = /^\d/.test(bodyTex) ? `${af.n}\\cdot ${bodyTex}` : `${af.n}${bodyTex}`;
    } else {
        body = `${fracToTex(af)}${bodyTex}`;
    }
    return { sign, body };
}

function joinSignedTerms(terms) {
    const valid = terms.filter(Boolean);
    if (valid.length === 0) return '0';
    return valid.map((t, i) => {
        if (i === 0) return t.sign === '-' ? `-${t.body}` : t.body;
        return t.sign === '-' ? ` - ${t.body}` : ` + ${t.body}`;
    }).join('');
}

function getVar() {
    const vars = ['x', 't'];
    return vars[rnd(0, vars.length - 1)];
}

function powTex(v, n, d = 1) {
    if (n === 0) return '';
    if (d === 1) {
        if (n === 1) return v;
        return `${v}^{${n}}`;
    }
    return `${v}^{\\frac{${n}}{${d}}}`;
}

function getNamedConstant() {
    const makers = [
        () => ({ expr: 'pi', tex: '\\pi' }),
        () => ({ expr: 'e', tex: 'e' }),
        () => { const p = rnd(2, 5); return { expr: `pi^${p}`, tex: `\\pi^{${p}}` }; },
        () => { const p = rnd(2, 5); return { expr: `e^${p}`, tex: `e^{${p}}` }; },
        () => ({ expr: 'sqrt(pi)', tex: '\\sqrt{\\pi}' }),
        () => ({ expr: 'sqrt(e)', tex: '\\sqrt{e}' }),
        () => { const k = rnd(2, 6); return { expr: `cos(${k})`, tex: `\\cos(${k})` }; },
        () => { const k = rnd(2, 9); return { expr: `log(${k})`, tex: `\\ln(${k})` }; }
    ];
    return makers[rnd(0, makers.length - 1)]();
}

// ==========================================
// Generators
// ==========================================
const generators = {
    basic: {
        generate: (v, diff) => {
            // Very hard: sometimes generate a fraction that simplifies via algebra first
            if (diff === 'very hard' && rnd(0, 2) === 0) {
                const a = rnz(-5, 5), b = rnz(-5, 5);
                const k = rnd(1, 3);
                const n = rnd(k + 2, k + 5);
                const m = rnd(k + 1, n - 1);
                const p1 = n - k, p2 = m - k;
                const expr = `(${a}*${v}^${n} + ${b}*${v}^${m}) / (${v}^${k})`;
                const tex = `\\frac{${joinSignedTerms([fmtTermTex(frac(a), powTex(v, n)), fmtTermTex(frac(b), powTex(v, m))])}}{${powTex(v, k)}}`;

                const F1 = frac(a, p1 + 1), F2 = frac(b, p2 + 1);
                const antiExpr = `(${fracToExpr(F1)}*${v}^${p1 + 1} + ${fracToExpr(F2)}*${v}^${p2 + 1})`;
                const antiTex = joinSignedTerms([fmtTermTex(F1, powTex(v, p1 + 1)), fmtTermTex(F2, powTex(v, p2 + 1))]) + ' + C';

                const simpTex = joinSignedTerms([fmtTermTex(frac(a), powTex(v, p1)), fmtTermTex(frac(b), powTex(v, p2))]);
                const steps = [
                    `Divide each term in the numerator by $ ${powTex(v, k)} $ first:`,
                    `$ \\int \\left(${simpTex}\\right)\\,d${v} $`,
                    `Apply the Power Rule $ \\int ${v}^n\\,d${v} = \\frac{${v}^{n+1}}{n+1} + C $ to each term.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            let numTerms = 1;
            if (diff === 'easy') numTerms = rnd(1, 3);
            else if (diff === 'medium') numTerms = rnd(1, 3);
            else if (diff === 'hard') numTerms = rnd(3, 4);
            else numTerms = rnd(3, 5);

            const intTerms = [];
            const antiTerms = [];
            const exprParts = [];
            const antiExprParts = [];
            const termExplanations = [];
            const usedKeys = new Set();

            const pool = diff === 'easy'
                ? ['poly', 'invx', 'exp', 'trig', 'const']
                : (diff === 'medium'
                    ? ['poly', 'negpoly', 'fracpoly', 'negrad', 'invx', 'exp', 'trig', 'const', 'sympow']
                    : ['poly', 'negpoly', 'fracpoly', 'negrad', 'invx', 'exp', 'baseexp', 'trig', 'const', 'sympow', 'symcoeff']);

            for (let i = 0; i < numTerms; i++) {
                let added = false;
                for (let attempt = 0; attempt < 24 && !added; attempt++) {
                    let kind = pool[rnd(0, pool.length - 1)];
                    if (intTerms.length === 0 && kind === 'const') kind = 'poly';
                    const cSuffix = ' + C';

                    if (kind === 'poly') {
                        const a = rnz(-6, 6);
                        const n = diff === 'easy' ? rnd(1, 4) : rnd(1, 6);
                        const key = `poly_${n}`;
                        if (usedKeys.has(key)) continue;
                        usedKeys.add(key);
                        const F = frac(a, n + 1);
                        intTerms.push(fmtTermTex(frac(a), powTex(v, n)));
                        antiTerms.push(fmtTermTex(F, powTex(v, n + 1)));
                        exprParts.push(`(${a}*${v}^${n})`);
                        antiExprParts.push(`(${fracToExpr(F)}*${v}^${n + 1})`);
                        termExplanations.push(`Power rule: $ \\int ${joinSignedTerms([fmtTermTex(frac(a), powTex(v, n))])}\\,d${v} = ${joinSignedTerms([fmtTermTex(F, powTex(v, n + 1))])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'negpoly') {
                        const a = rnz(-5, 5);
                        const k = rnd(2, 5); // x^(-k), k != 1
                        const key = `negpoly_${k}`;
                        if (usedKeys.has(key)) continue;
                        usedKeys.add(key);
                        const newPow = -k + 1;
                        const F = frac(a, newPow);
                        const inTex = rnd(0, 1) === 0 ? `${v}^{-${k}}` : `\\frac{1}{${v}^{${k}}}`;
                        const inFmt = fmtTermTex(frac(a), inTex);
                        intTerms.push(inFmt);
                        antiTerms.push(fmtTermTex(F, `${v}^{${newPow}}`));
                        exprParts.push(`(${a}*${v}^(-${k}))`);
                        antiExprParts.push(`(${fracToExpr(F)}*${v}^(${newPow}))`);
                        const aPre = a === 1 ? '' : (a === -1 ? '-' : a);
                        termExplanations.push(`Power rule: $ \\int ${joinSignedTerms([inFmt])}\\,d${v} = \\int ${aPre}${v}^{-${k}}\\,d${v} = ${joinSignedTerms([fmtTermTex(F, `${v}^{${newPow}}`)])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'fracpoly') {
                        const a = rnz(-6, 6);
                        const pairs = [[1, 2], [3, 2], [5, 2], [1, 3], [2, 3]];
                        const [pNum, pDen] = pairs[rnd(0, pairs.length - 1)];
                        const key = `fracpoly_${pNum}_${pDen}`;
                        if (usedKeys.has(key)) continue;
                        usedKeys.add(key);
                        const newNum = pNum + pDen;
                        const F = fracMul(frac(a), frac(pDen, newNum));
                        const inTex = (pDen === 2 && pNum === 1)
                            ? `\\sqrt{${v}}`
                            : (pDen === 2 ? `\\sqrt{${v}^{${pNum}}}` : `${v}^{\\frac{${pNum}}{${pDen}}}`);
                        intTerms.push(fmtTermTex(frac(a), inTex));
                        antiTerms.push(fmtTermTex(F, powTex(v, newNum, pDen)));
                        exprParts.push(`(${a}*${v}^(${pNum}/${pDen}))`);
                        antiExprParts.push(`(${fracToExpr(F)}*${v}^(${newNum}/${pDen}))`);
                        const aPre = a === 1 ? '' : (a === -1 ? '-' : a);
                        termExplanations.push(`Power rule: $ \\int ${joinSignedTerms([fmtTermTex(frac(a), inTex)])}\\,d${v} = \\int ${aPre}${v}^{${pNum}/${pDen}}\\,d${v} = ${joinSignedTerms([fmtTermTex(F, powTex(v, newNum, pDen))])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'negrad') {
                        // e.g. a / x^(7/10) (Q16) or a / sqrt(x)
                        const a = rnz(-5, 5);
                        const pairs = [[1, 2], [1, 3], [3, 4], [7, 10], [2, 5]];
                        const [pNum, pDen] = pairs[rnd(0, pairs.length - 1)];
                        const key = `negrad_${pNum}_${pDen}`;
                        if (usedKeys.has(key)) continue;
                        usedKeys.add(key);
                        const newNum = pDen - pNum; // > 0 since pNum < pDen
                        const F = fracMul(frac(a), frac(pDen, newNum));
                        const denTex = (pNum === 1 && pDen === 2) ? `\\sqrt{${v}}` : `${v}^{${pNum}/${pDen}}`;
                        intTerms.push(fmtTermTex(frac(a), `\\frac{1}{${denTex}}`));
                        antiTerms.push(fmtTermTex(F, powTex(v, newNum, pDen)));
                        exprParts.push(`(${a}*${v}^(-${pNum}/${pDen}))`);
                        antiExprParts.push(`(${fracToExpr(F)}*${v}^(${newNum}/${pDen}))`);
                        const aPre = a === 1 ? '' : (a === -1 ? '-' : a);
                        termExplanations.push(`Power rule: $ \\int \\frac{${a}}{${denTex}}\\,d${v} = \\int ${aPre}${v}^{-${pNum}/${pDen}}\\,d${v} = ${joinSignedTerms([fmtTermTex(F, powTex(v, newNum, pDen))])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'sympow') {
                        // e.g. x^pi (Q39) or e/x
                        if (rnd(0, 1) === 0) {
                            if (usedKeys.has('sympow_pi')) continue;
                            usedKeys.add('sympow_pi');
                            intTerms.push(fmtTermTex(frac(1), `${v}^{\\pi}`));
                            antiTerms.push(fmtTermTex(frac(1), `\\frac{${v}^{\\pi + 1}}{\\pi + 1}`));
                            exprParts.push(`(${v}^pi)`);
                            antiExprParts.push(`(${v}^(pi + 1)/(pi + 1))`);
                            termExplanations.push(`Power rule ($ \\pi $ is constant): $ \\int ${v}^{\\pi}\\,d${v} = \\frac{${v}^{\\pi + 1}}{\\pi + 1}${cSuffix} $`);
                            added = true;
                        } else {
                            if (usedKeys.has('invx')) continue;
                            usedKeys.add('invx');
                            const isNeg = rnd(0, 1) === 1;
                            intTerms.push(fmtTermTex(frac(isNeg ? -1 : 1), `\\frac{e}{${v}}`));
                            antiTerms.push(fmtTermTex(frac(isNeg ? -1 : 1), `e\\ln|${v}|`));
                            exprParts.push(`(${isNeg ? '-' : ''}e/${v})`);
                            antiExprParts.push(`(${isNeg ? '-' : ''}e*log(abs(${v})))`);
                            termExplanations.push(`Log rule ($ e $ is constant): $ \\int \\frac{${isNeg ? '-' : ''}e}{${v}}\\,d${v} = ${isNeg ? '-' : ''}e\\ln|${v}|${cSuffix} $`);
                            added = true;
                        }
                    } else if (kind === 'symcoeff') {
                        // e.g. e^3 * x^4 or sqrt(pi) * e^x (Q44)
                        if (rnd(0, 1) === 0) {
                            const p = rnd(2, 4), n = rnd(2, 4);
                            const key = `poly_${n}`;
                            if (usedKeys.has(key)) continue;
                            usedKeys.add(key);
                            intTerms.push(fmtTermTex(frac(1), `e^{${p}}${v}^{${n}}`));
                            antiTerms.push(fmtTermTex(frac(1), `\\frac{e^{${p}}}{${n + 1}}${v}^{${n + 1}}`));
                            exprParts.push(`(e^${p}*${v}^${n})`);
                            antiExprParts.push(`(e^${p}/${n + 1}*${v}^${n + 1})`);
                            termExplanations.push(`Power rule ($ e^{${p}} $ is constant): $ \\int e^{${p}}${v}^{${n}}\\,d${v} = \\frac{e^{${p}}}{${n + 1}}${v}^{${n + 1}}${cSuffix} $`);
                            added = true;
                        } else {
                            if (usedKeys.has('exp')) continue;
                            usedKeys.add('exp');
                            intTerms.push(fmtTermTex(frac(1), `\\sqrt{\\pi}e^{${v}}`));
                            antiTerms.push(fmtTermTex(frac(1), `\\sqrt{\\pi}e^{${v}}`));
                            exprParts.push(`(sqrt(pi)*e^${v})`);
                            antiExprParts.push(`(sqrt(pi)*e^${v})`);
                            termExplanations.push(`Exponential rule ($ \\sqrt{\\pi} $ is constant): $ \\int \\sqrt{\\pi}e^{${v}}\\,d${v} = \\sqrt{\\pi}e^{${v}}${cSuffix} $`);
                            added = true;
                        }
                    } else if (kind === 'invx') {
                        if (usedKeys.has('invx')) continue;
                        usedKeys.add('invx');
                        const a = rnz(-6, 6);
                        intTerms.push(fmtTermTex(frac(a), `\\frac{1}{${v}}`));
                        antiTerms.push(fmtTermTex(frac(a), `\\ln|${v}|`));
                        exprParts.push(`(${a}/${v})`);
                        antiExprParts.push(`(${a}*log(abs(${v})))`);
                        termExplanations.push(`Log rule: $ \\int \\frac{${a}}{${v}}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(a), `\\ln|${v}|`)])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'exp') {
                        if (usedKeys.has('exp')) continue;
                        usedKeys.add('exp');
                        const a = rnz(-5, 5);
                        intTerms.push(fmtTermTex(frac(a), `e^{${v}}`));
                        antiTerms.push(fmtTermTex(frac(a), `e^{${v}}`));
                        exprParts.push(`(${a}*e^${v})`);
                        antiExprParts.push(`(${a}*e^${v})`);
                        termExplanations.push(`Exponential rule: $ \\int ${joinSignedTerms([fmtTermTex(frac(a), `e^{${v}}`)])}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(a), `e^{${v}}`)])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'baseexp') {
                        const a = rnz(-4, 4);
                        const b = rnd(2, 5);
                        const key = `baseexp_${b}`;
                        if (usedKeys.has(key)) continue;
                        usedKeys.add(key);
                        const aNum = Math.abs(a) === 1 ? '' : `${Math.abs(a)} \\cdot `;
                        const antiBody = `\\frac{${aNum}${b}^{${v}}}{\\ln(${b})}`;
                        intTerms.push(fmtTermTex(frac(a), `${b}^{${v}}`));
                        antiTerms.push(fmtTermTex(frac(a < 0 ? -1 : 1), antiBody));
                        exprParts.push(`(${a}*${b}^${v})`);
                        antiExprParts.push(`(${a}*${b}^${v}/log(${b}))`);
                        termExplanations.push(`Exponential rule: $ \\int ${joinSignedTerms([fmtTermTex(frac(a), `${b}^{${v}}`)])}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(a < 0 ? -1 : 1), antiBody)])}${cSuffix} $`);
                        added = true;
                    } else if (kind === 'trig') {
                        const a = rnz(-5, 5);
                        const isSin = rnd(0, 1) === 1;
                        const key = isSin ? 'trig_sin' : 'trig_cos';
                        if (usedKeys.has(key)) continue;
                        usedKeys.add(key);
                        const inFn = isSin ? `\\sin(${v})` : `\\cos(${v})`;
                        const outFn = isSin ? `\\cos(${v})` : `\\sin(${v})`;
                        const outCoeff = isSin ? -a : a;
                        intTerms.push(fmtTermTex(frac(a), inFn));
                        antiTerms.push(fmtTermTex(frac(outCoeff), outFn));
                        exprParts.push(`(${a}*${isSin ? 'sin' : 'cos'}(${v}))`);
                        antiExprParts.push(`(${outCoeff}*${isSin ? 'cos' : 'sin'}(${v}))`);
                        termExplanations.push(`Trig rule: $ \\int ${joinSignedTerms([fmtTermTex(frac(a), inFn)])}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(outCoeff), outFn)])}${cSuffix} $`);
                        added = true;
                    } else {
                        if (usedKeys.has('const')) continue;
                        usedKeys.add('const');
                        // Constant (integer or named constant like pi, cos(3), ln(2))
                        if (rnd(0, 1) === 0) {
                            const c = rnz(-9, 9);
                            intTerms.push(fmtTermTex(frac(c), ''));
                            antiTerms.push(fmtTermTex(frac(c), v));
                            exprParts.push(`(${c})`);
                            antiExprParts.push(`(${c}*${v})`);
                            termExplanations.push(`Constant rule: $ \\int ${c}\\,d${v} = ${c}${v}${cSuffix} $`);
                        } else {
                            const c = getNamedConstant();
                            intTerms.push(fmtTermTex(frac(1), c.tex));
                            antiTerms.push(fmtTermTex(frac(1), `${c.tex}\\,${v}`));
                            exprParts.push(`(${c.expr})`);
                            antiExprParts.push(`(${c.expr}*${v})`);
                            termExplanations.push(`Constant rule ($ ${c.tex} $ is constant): $ \\int ${c.tex}\\,d${v} = ${c.tex}\\,${v}${cSuffix} $`);
                        }
                        added = true;
                    }
                }
            }

            const actualTerms = intTerms.length;
            const expr = exprParts.join(' + ');
            const tex = joinSignedTerms(intTerms);
            const antiExpr = antiExprParts.join(' + ');
            const antiTex = joinSignedTerms(antiTerms) + ' + C';
            const steps = [
                ...(actualTerms > 1 ? [`Integrate term by term:`] : []),
                ...termExplanations,
                ...(actualTerms > 1 ? [`Combine the integrated terms and add a single constant of integration ($ + C $).`] : []),
                `Final Answer: $ ${antiTex} $`
            ];
            return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, shape: `sum(${[...usedKeys].map(k => k.split('_')[0]).sort().join('+')})` };
        }
    },

    usub: {
        generate: (v, diff) => {
            const fmtLinearDx = (k) => {
                if (k === 1) return `du = d${v}`;
                if (k === -1) return `du = -d${v}`;
                return `du = ${k}\\,d${v}`;
            };
            const fmtDxFromLinear = (k) => {
                if (k === 1) return `du`;
                if (k === -1) return `-du`;
                return `\\frac{du}{${k}}`;
            };
            const fmtCoeff = (val) => (val === 1 ? '' : (val === -1 ? '-' : `${val}`));
            const fmtSignedParen = (exprTex, isNeg) => (isNeg ? `\\left(${exprTex}\\right)` : exprTex);
            const fmtFracBody = (f, body) => joinSignedTerms([fmtTermTex(f, body)]);

            const patterns = diff === 'easy'
                ? [
                    'linear_pow', 'linear_pow', 'linear_pow', 'linear_pow',
                    'linear_trig', 'linear_trig', 'linear_trig', 'linear_trig',
                    'linear_exp', 'linear_exp', 'linear_exp', 'linear_exp',
                    'linear_log', 'linear_log', 'linear_log', 'linear_log',
                    'sym_linear_trig'
                ]
                : (diff === 'medium'
                    ? ['poly_pow', 'poly_exp', 'poly_log', 'linear_rad', 'linear_negpow', 'poly_rad_den', 'exp_pow', 'exp_log', 'log_shift_den']
                    : (diff === 'hard'
                        ? ['trig_pow', 'log_pow', 'rad_trig', 'trig_shift_den', 'log_trig']
                        : ['double_usub_exp_trig', 'backsub_rad', 'sum_two_usub']));
            const pat = patterns[rnd(0, patterns.length - 1)];

            if (pat === 'linear_pow') {
                // e.g. int (3x + 5)^6 dx (Q6) or int c(kx + b)^n dx with fractional result
                const k = rnz(-6, 6);
                const b = rnz(-8, 8);
                const n = rnd(2, 6);
                const c = rnd(0, 1) === 0 ? 1 : rnz(-5, 5);
                const mF = frac(c, k);
                const F = frac(c, k * (n + 1));
                const uTex = joinSignedTerms([fmtTermTex(frac(k), v), fmtTermTex(frac(b), '')]);
                const uExpr = `(${k}*${v} + ${b})`;
                const expr = `(${c}*(${uExpr})^${n})`;
                const tex = `${fmtCoeff(c)}\\left(${uTex}\\right)^{${n}}`;
                const antiExpr = `(${fracToExpr(F)}*(${uExpr})^${n + 1})`;
                const antiTex = `${fmtFracBody(F, `\\left(${uTex}\\right)^{${n + 1}}`)} + C`;
                const dxRep = fmtDxFromLinear(k);
                const steps = [
                    `Let $ u = ${uTex} $, so $ ${fmtLinearDx(k)} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${dxRep} $. Replace $ ${uTex} $ and $ d${v} $: $ \\int ${fmtCoeff(c)}u^{${n}} \\cdot ${fmtSignedParen(dxRep, k < 0)} $`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, `u^{${n}}`)}\\,du = ${fmtFracBody(F, `u^{${n + 1}}`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'linear_trig') {
                // e.g. int 2 cos(8t) dt (Q20)
                const k = rnz(-8, 8);
                const b = rnd(0, 1) === 0 ? 0 : rnz(-5, 5);
                const c = rnz(-5, 5);
                const isSin = rnd(0, 1) === 1;
                const fnName = isSin ? 'sin' : 'cos';
                const outFnName = isSin ? 'cos' : 'sin';
                const mF = frac(c, k);
                const outF = frac(isSin ? -c : c, k);
                const uTex = b === 0 ? `${fmtCoeff(k)}${v}` : joinSignedTerms([fmtTermTex(frac(k), v), fmtTermTex(frac(b), '')]);
                const uExpr = b === 0 ? `(${k}*${v})` : `(${k}*${v} + ${b})`;
                const expr = `(${c}*${fnName}(${uExpr}))`;
                const tex = `${fmtCoeff(c)}\\${fnName}(${uTex})`;
                const antiExpr = `(${fracToExpr(outF)}*${outFnName}(${uExpr}))`;
                const antiTex = `${fmtFracBody(outF, `\\${outFnName}(${uTex})`)} + C`;
                const dxRep = fmtDxFromLinear(k);
                const steps = [
                    `Let $ u = ${uTex} $, so $ ${fmtLinearDx(k)} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${dxRep} $. Replace $ ${uTex} $ and $ d${v} $: $ \\int ${fmtCoeff(c)}\\${fnName}(u) \\cdot ${fmtSignedParen(dxRep, k < 0)} $`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, `\\${fnName}(u)`)}\\,du = ${fmtFracBody(outF, `\\${outFnName}(u)`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'linear_exp') {
                // e.g. int (7 e^(3t))/8 dt (Q34)
                const k = rnz(-6, 6);
                const b = rnd(0, 2) === 0 ? rnz(-5, 5) : 0;
                const c = rnz(-7, 7);
                const d = rnd(0, 1) === 0 ? 1 : rnd(2, 8);
                const inF = frac(c, d);
                const mF = frac(c, d * k);
                const uTex = b === 0 ? `${fmtCoeff(k)}${v}` : joinSignedTerms([fmtTermTex(frac(k), v), fmtTermTex(frac(b), '')]);
                const uExpr = b === 0 ? `(${k}*${v})` : `(${k}*${v} + ${b})`;
                const expr = `(${fracToExpr(inF)}*e^(${uExpr}))`;
                const tex = d === 1 ? fmtFracBody(inF, `e^{${uTex}}`) : `\\frac{${fmtCoeff(inF.n)}e^{${uTex}}}{${inF.d}}`;
                const antiExpr = `(${fracToExpr(mF)}*e^(${uExpr}))`;
                const antiTex = `${fmtFracBody(mF, `e^{${uTex}}`)} + C`;
                const dxRep = fmtDxFromLinear(k);
                const steps = [
                    `Let $ u = ${uTex} $, so $ ${fmtLinearDx(k)} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${dxRep} $. Replace $ ${uTex} $ and $ d${v} $: $ \\int ${fmtFracBody(inF, 'e^{u}')} \\cdot ${fmtSignedParen(dxRep, k < 0)} $`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, 'e^{u}')}\\,du = ${fmtFracBody(mF, 'e^{u}')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'linear_log') {
                // e.g. int dt / (300 - t) (Q8) or int c / (kx + b) dx (keep denominator nonzero on [0.4, 3.5])
                const negK = rnd(0, 1) === 1;
                const k = negK ? -rnd(1, 5) : rnd(1, 6);
                const b = negK ? rnd(25, 300) : rnd(1, 10);
                const c = rnd(0, 1) === 0 ? 1 : rnz(-5, 5);
                const mF = frac(c, k);
                const uTex = negK
                    ? `${b} - ${k === -1 ? v : `${Math.abs(k)}${v}`}`
                    : `${k === 1 ? v : `${k}${v}`} + ${b}`;
                const uExpr = `(${b} + ${k}*${v})`;
                const expr = `(${c}/(${uExpr}))`;
                const tex = `\\frac{${c}}{${uTex}}`;
                const antiExpr = `(${fracToExpr(mF)}*log(abs(${uExpr})))`;
                const antiTex = `${fmtFracBody(mF, `\\ln|${uTex}|`)} + C`;
                const dxRep = fmtDxFromLinear(k);
                const steps = [
                    `Let $ u = ${uTex} $, so $ ${fmtLinearDx(k)} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${dxRep} $. Replace $ ${uTex} $ and $ d${v} $: $ \\int \\frac{${c}}{u} \\cdot ${fmtSignedParen(dxRep, k < 0)} $`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, '\\frac{1}{u}')}\\,du = ${fmtFracBody(mF, '\\ln|u|')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'sym_linear_trig') {
                // e.g. int pi sin(e*x) dx (Q22)
                const isSin = rnd(0, 1) === 1;
                const fnName = isSin ? 'sin' : 'cos';
                const outFn = isSin ? 'cos' : 'sin';
                const sign = isSin ? '-' : '';
                const swap = rnd(0, 1) === 1;
                const outC = swap ? { t: 'e', e: 'e' } : { t: '\\pi', e: 'pi' };
                const inC = swap ? { t: '\\pi', e: 'pi' } : { t: 'e', e: 'e' };
                const argTex = inC.t === '\\pi' ? `\\pi ${v}` : `${inC.t}${v}`;
                const expr = `(${outC.e}*${fnName}(${inC.e}*${v}))`;
                const tex = `${outC.t}\\${fnName}(${argTex})`;
                const antiExpr = `(${sign}(${outC.e}/${inC.e})*${outFn}(${inC.e}*${v}))`;
                const antiTex = `${sign}\\frac{${outC.t}}{${inC.t}}\\${outFn}(${argTex}) + C`;
                const steps = [
                    `Treat $ ${outC.t} $ and $ ${inC.t} $ as constants. Let $ u = ${argTex} $, so $ du = ${inC.t}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${inC.t}} $. Substitute: $ \\int ${outC.t}\\${fnName}(u) \\cdot \\frac{du}{${inC.t}} $`,
                    `Simplify and integrate: $ \\frac{${outC.t}}{${inC.t}}\\int \\${fnName}(u)\\,du = ${sign}\\frac{${outC.t}}{${inC.t}}\\${outFn}(u) + C $`,
                    `Substitute back $ u = ${argTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, shape: 'sym_linear_trig' };
            }

            if (pat === 'poly_pow') {
                // e.g. int t^3 (3t^4 - 5)^4 dt (Q2)
                const p = rnd(2, 4), a = rnd(1, 5), b = rnz(-7, 7), n = rnd(2, 5);
                const c = rnd(0, 1) === 0 ? 1 : rnz(-5, 5);
                const ap = a * p;
                const mF = frac(c, ap);
                const F = frac(c, ap * (n + 1));
                const uTex = joinSignedTerms([fmtTermTex(frac(a), powTex(v, p)), fmtTermTex(frac(b), '')]);
                const uExpr = `(${a}*${v}^${p} + ${b})`;
                const dxPow = powTex(v, p - 1);
                const cTerm = joinSignedTerms([fmtTermTex(frac(c), dxPow)]);
                const expr = `(${c}*${v}^${p - 1}*(${uExpr})^${n})`;
                const tex = `${cTerm}\\left(${uTex}\\right)^{${n}}`;
                const antiExpr = `(${fracToExpr(F)}*(${uExpr})^${n + 1})`;
                const antiTex = `${fmtFracBody(F, `\\left(${uTex}\\right)^{${n + 1}}`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = ${ap}${dxPow}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${ap}${dxPow}} $. Substitute: $ \\int ${cTerm} \\cdot u^{${n}} \\cdot \\frac{du}{${ap}${dxPow}} $ (cancel $ ${dxPow} $).`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, `u^{${n}}`)}\\,du = ${fmtFracBody(F, `u^{${n + 1}}`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'poly_exp') {
                // e.g. int 9t e^(-t^2) dt (Q14)
                const p = rnd(2, 3);
                const a = rnd(0, 1) === 0 ? -1 : rnz(-3, 2);
                const c = rnz(-9, 9);
                const ap = a * p;
                const mF = frac(c, ap);
                const dxPow = powTex(v, p - 1);
                const uTex = `${fmtCoeff(a)}${v}^{${p}}`;
                const uExpr = `(${a}*${v}^${p})`;
                const cTerm = joinSignedTerms([fmtTermTex(frac(c), dxPow)]);
                const expr = `(${c}*${v}^${p - 1}*e^(${uExpr}))`;
                const tex = `${cTerm} e^{${uTex}}`;
                const antiExpr = `(${fracToExpr(mF)}*e^(${uExpr}))`;
                const antiTex = `${fmtFracBody(mF, `e^{${uTex}}`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = ${ap}${dxPow}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${ap}${dxPow}} $. Substitute: $ \\int ${cTerm} \\cdot e^{u} \\cdot \\frac{du}{${ap}${dxPow}} $ (cancel $ ${dxPow} $).`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, 'e^{u}')}\\,du = ${fmtFracBody(mF, 'e^{u}')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'poly_log') {
                const p = rnd(2, 3), a = rnd(1, 4), b = rnd(1, 7), c = rnz(-6, 6);
                const ap = a * p;
                const mF = frac(c, ap);
                const dxPow = powTex(v, p - 1);
                const uTex = `${fmtCoeff(a)}${v}^{${p}} + ${b}`;
                const uExpr = `(${a}*${v}^${p} + ${b})`;
                const cTerm = joinSignedTerms([fmtTermTex(frac(c), dxPow)]);
                const expr = `(${c}*${v}^${p - 1}/(${uExpr}))`;
                const tex = `\\frac{${cTerm}}{${uTex}}`;
                const antiExpr = `(${fracToExpr(mF)}*log(abs(${uExpr})))`;
                const antiTex = `${fmtFracBody(mF, `\\ln|${uTex}|`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = ${ap}${dxPow}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${ap}${dxPow}} $. Substitute: $ \\int \\frac{${cTerm}}{u} \\cdot \\frac{du}{${ap}${dxPow}} $ (cancel $ ${dxPow} $).`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, '\\frac{1}{u}')}\\,du = ${fmtFracBody(mF, '\\ln|u|')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'linear_rad') {
                // e.g. int sqrt(2 - 9t) dt (Q26) — keep inside > 0 on [0.4, 3.5]
                const negK = rnd(0, 1) === 1;
                const k = negK ? -rnd(2, 5) : rnd(2, 6);
                const b = negK ? rnd(20, 40) : rnd(1, 9);
                const mF = frac(1, k);
                const F = frac(2, 3 * k);
                const uTex = negK ? `${b} - ${Math.abs(k)}${v}` : `${k}${v} + ${b}`;
                const uExpr = `(${b} + ${k}*${v})`;
                const expr = `sqrt(${uExpr})`;
                const tex = `\\sqrt{${uTex}}`;
                const antiExpr = `(${fracToExpr(F)}*(${uExpr})^(3/2))`;
                const antiTex = `${fmtFracBody(F, `\\left(${uTex}\\right)^{3/2}`)} + C`;
                const dxRep = fmtDxFromLinear(k);
                const steps = [
                    `Rewrite the radical as $ \\left(${uTex}\\right)^{1/2} $. Let $ u = ${uTex} $, so $ ${fmtLinearDx(k)} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${dxRep} $. Substitute: $ \\int u^{1/2} \\cdot ${fmtSignedParen(dxRep, k < 0)} $`,
                    `Integrate: $ ${fmtFracBody(mF, '')} \\cdot \\frac{2}{3}u^{3/2} + C = ${fmtFracBody(F, 'u^{3/2}')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'linear_negpow') {
                // e.g. int 5 / (4(3x - 7)^7) dx (Q21)
                const c = rnd(1, 7), d = rnd(2, 6), k = rnd(2, 5), b = rnd(1, 8), n = rnd(3, 7);
                const mF = frac(c, d * k);
                const newPow = -(n - 1);
                const F = frac(c, d * k * newPow);
                const uTex = `${k}${v} + ${b}`;
                const uExpr = `(${k}*${v} + ${b})`;
                const expr = `(${c}/(${d}*(${uExpr})^${n}))`;
                const tex = `\\frac{${c}}{${d}(${uTex})^{${n}}}`;
                const antiExpr = `(${fracToExpr(F)}*(${uExpr})^(${newPow}))`;
                const antiTex = `${fmtFracBody(F, `(${uTex})^{${newPow}}`)} + C`;
                const dxRep = fmtDxFromLinear(k);
                const steps = [
                    `Rewrite as $ \\frac{${c}}{${d}}(${uTex})^{-${n}} $. Let $ u = ${uTex} $, so $ ${fmtLinearDx(k)} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${dxRep} $. Substitute: $ \\int \\frac{${c}}{${d}}u^{-${n}} \\cdot ${dxRep} $`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, `u^{-${n}}`)}\\,du = ${fmtFracBody(F, `u^{${newPow}}`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'poly_rad_den') {
                // e.g. int t / sqrt(3t^2 + 5) dt (Q19)
                const a = rnd(2, 5), b = rnd(1, 7), c = rnd(1, 4);
                const mF = frac(c, 2 * a);
                const F = frac(c, a); // (c/(2a)) * 2 = c/a
                const uTex = `${a}${v}^{2} + ${b}`;
                const uExpr = `(${a}*${v}^2 + ${b})`;
                const cTerm = c === 1 ? v : `${c}${v}`;
                const expr = `(${c}*${v}/sqrt(${uExpr}))`;
                const tex = `\\frac{${cTerm}}{\\sqrt{${uTex}}}`;
                const antiExpr = `(${fracToExpr(F)}*sqrt(${uExpr}))`;
                const antiTex = `${fmtFracBody(F, `\\sqrt{${uTex}}`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = ${2 * a}${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${2 * a}${v}} $. Substitute: $ \\int \\frac{${cTerm}}{u^{1/2}} \\cdot \\frac{du}{${2 * a}${v}} $ (cancel $ ${v} $).`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, 'u^{-1/2}')}\\,du = ${fmtFracBody(mF, '')} \\cdot 2u^{1/2} + C = ${fmtFracBody(F, '\\sqrt{u}')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'exp_pow') {
                // e.g. int e^x (e^x + 9)^8 dx (Q11)
                const b = rnd(1, 9), n = rnd(3, 8);
                const F = frac(1, n + 1);
                const uTex = `e^{${v}} + ${b}`;
                const uExpr = `(e^${v} + ${b})`;
                const expr = `(e^${v}*(${uExpr})^${n})`;
                const tex = `e^{${v}}(${uTex})^{${n}}`;
                const antiExpr = `(${fracToExpr(F)}*(${uExpr})^${n + 1})`;
                const antiTex = `${fmtFracBody(F, `(${uTex})^{${n + 1}}`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = e^{${v}}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{e^{${v}}} $. Substitute: $ \\int e^{${v}} u^{${n}} \\cdot \\frac{du}{e^{${v}}} $ (cancel $ e^{${v}} $).`,
                    `Integrate: $ \\int u^{${n}}\\,du = ${fmtFracBody(F, `u^{${n + 1}}`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'exp_log') {
                // e.g. int e^x / (e^x + 8) dx (Q27)
                const a = rnd(1, 5), b = rnd(1, 9);
                const uTex = `e^{${v}} + ${b}`;
                const uExpr = `(e^${v} + ${b})`;
                const aPre = fmtCoeff(a);
                const expr = `(${a}*e^${v}/(${uExpr}))`;
                const tex = `\\frac{${aPre}e^{${v}}}{${uTex}}`;
                const antiExpr = `(${a}*log(abs(${uExpr})))`;
                const antiTex = `${aPre}\\ln|${uTex}| + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = e^{${v}}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{e^{${v}}} $. Substitute: $ \\int \\frac{${aPre}e^{${v}}}{u} \\cdot \\frac{du}{e^{${v}}} $ (cancel $ e^{${v}} $).`,
                    `Integrate: $ \\int \\frac{${a}}{u}\\,du = ${aPre}\\ln|u| + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'log_shift_den') {
                // e.g. int 6 / (5x(ln(x) - 3)) dx (Q29) — avoid ln(x)+b=0 on [0.4, 3.5]
                const c = rnd(1, 7), d = rnd(2, 6);
                const b = rnd(0, 1) === 0 ? rnd(2, 6) : -rnd(3, 6);
                const F = frac(c, d);
                const uTex = b > 0 ? `\\ln(${v}) + ${b}` : `\\ln(${v}) - ${Math.abs(b)}`;
                const uExpr = `(log(${v}) + ${b})`;
                const expr = `(${c}/(${d}*${v}*(${uExpr})))`;
                const tex = `\\frac{${c}}{${d}${v}(${uTex})}`;
                const antiExpr = `(${fracToExpr(F)}*log(abs(${uExpr})))`;
                const antiTex = `${fmtFracBody(F, `\\ln|${uTex}|`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = \\frac{1}{${v}}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${v}\\,du $. Substitute: $ \\int \\frac{${c}}{${d}${v} u} \\cdot (${v}\\,du) $ (cancel $ ${v} $).`,
                    `Integrate: $ \\int ${fmtFracBody(F, '\\frac{1}{u}')}\\,du = ${fmtFracBody(F, '\\ln|u|')} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'trig_pow') {
                const n = rnd(2, 4), a = rnz(-4, 4);
                const sinBase = rnd(0, 1) === 1;
                if (sinBase) {
                    const F = frac(a, n + 1);
                    const expr = `(${a}*sin(${v})^${n}*cos(${v}))`;
                    const tex = `${fmtCoeff(a)}\\sin^{${n}}(${v})\\cos(${v})`;
                    const antiExpr = `(${fracToExpr(F)}*sin(${v})^${n + 1})`;
                    const antiTex = `${fmtFracBody(F, `\\sin^{${n + 1}}(${v})`)} + C`;
                    const steps = [
                        `Let $ u = \\sin(${v}) $, so $ du = \\cos(${v})\\,d${v} $.`,
                        `Solve for $ d${v} $: $ d${v} = \\frac{du}{\\cos(${v})} $. Substitute: $ \\int ${fmtCoeff(a)}u^{${n}}\\cos(${v}) \\cdot \\frac{du}{\\cos(${v})} $ (cancel $ \\cos(${v}) $).`,
                        `Simplify and integrate: $ \\int ${fmtCoeff(a)}u^{${n}}\\,du = ${fmtFracBody(F, `u^{${n + 1}}`)} + C $`,
                        `Substitute back $ u = \\sin(${v}) $`,
                        `Final Answer: $ ${antiTex} $`
                    ];
                    return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
                } else {
                    const F = frac(-a, n + 1);
                    const expr = `(${a}*cos(${v})^${n}*sin(${v}))`;
                    const tex = `${fmtCoeff(a)}\\cos^{${n}}(${v})\\sin(${v})`;
                    const antiExpr = `(${fracToExpr(F)}*cos(${v})^${n + 1})`;
                    const antiTex = `${fmtFracBody(F, `\\cos^{${n + 1}}(${v})`)} + C`;
                    const steps = [
                        `Let $ u = \\cos(${v}) $, so $ du = -\\sin(${v})\\,d${v} $.`,
                        `Solve for $ d${v} $: $ d${v} = \\frac{du}{-\\sin(${v})} $. Substitute: $ \\int ${fmtCoeff(a)}u^{${n}}\\sin(${v}) \\cdot \\frac{du}{-\\sin(${v})} $ (cancel $ \\sin(${v}) $).`,
                        `Simplify and integrate: $ \\int ${fmtCoeff(-a)}u^{${n}}\\,du = ${fmtFracBody(F, `u^{${n + 1}}`)} + C $`,
                        `Substitute back $ u = \\cos(${v}) $`,
                        `Final Answer: $ ${antiTex} $`
                    ];
                    return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
                }
            }

            if (pat === 'rad_trig') {
                // e.g. int cos(root[4](x)) / root[4](x^3) dx (Q5)
                const r = rnd(3, 5);
                const isSin = rnd(0, 1) === 1;
                const fnName = isSin ? 'sin' : 'cos';
                const outFn = isSin ? 'cos' : 'sin';
                const outF = frac(isSin ? -r : r);
                const expr = `(${fnName}(${v}^(1/${r}))/(${v}^(${r - 1}/${r})))`;
                const tex = `\\frac{\\${fnName}(\\sqrt[${r}]{${v}})}{\\sqrt[${r}]{${v}^{${r - 1}}}}`;
                const antiExpr = `(${fracToExpr(outF)}*${outFn}(${v}^(1/${r})))`;
                const antiTex = `${fmtFracBody(outF, `\\${outFn}(\\sqrt[${r}]{${v}})`)} + C`;
                const steps = [
                    `Let $ u = \\sqrt[${r}]{${v}} = ${v}^{1/${r}} $, so $ du = \\frac{1}{${r}}${v}^{-${r - 1}/${r}}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${r}${v}^{${r - 1}/${r}}\\,du $. Substitute: $ \\int \\frac{\\${fnName}(u)}{${v}^{${r - 1}/${r}}} \\cdot ${r}${v}^{${r - 1}/${r}}\\,du $ (cancel $ ${v}^{${r - 1}/${r}} $).`,
                    `Integrate: $ \\int ${r}\\${fnName}(u)\\,du = ${fmtFracBody(outF, `\\${outFn}(u)`)} + C $`,
                    `Substitute back $ u = \\sqrt[${r}]{${v}} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'trig_shift_den') {
                // e.g. int 3 sin(4t) / (8(cos(4t) + 7)^5) dt (Q36)
                const c = rnd(1, 5), d = rnd(2, 8), k = rnd(2, 4), b = rnd(2, 7), n = rnd(3, 5);
                const mF = frac(-c, d * k);
                const newPow = -(n - 1);
                const F = frac(-c, d * k * newPow);
                const uTex = `\\cos(${k}${v}) + ${b}`;
                const uExpr = `(cos(${k}*${v}) + ${b})`;
                const expr = `(${c}*sin(${k}*${v})/(${d}*(${uExpr})^${n}))`;
                const tex = `\\frac{${fmtCoeff(c)}\\sin(${k}${v})}{${d}(${uTex})^{${n}}}`;
                const antiExpr = `(${fracToExpr(F)}*(${uExpr})^(${newPow}))`;
                const antiTex = `${fmtFracBody(F, `(${uTex})^{${newPow}}`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = -${k}\\sin(${k}${v})\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{-${k}\\sin(${k}${v})} $. Substitute: $ \\int \\frac{${fmtCoeff(c)}\\sin(${k}${v})}{${d}u^{${n}}} \\cdot \\frac{du}{-${k}\\sin(${k}${v})} $ (cancel $ \\sin(${k}${v}) $).`,
                    `Simplify and integrate: $ \\int ${fmtFracBody(mF, `u^{-${n}}`)}\\,du = ${fmtFracBody(F, `u^{${newPow}}`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'log_trig') {
                // e.g. int 8 sin(ln(6x) + 4) / (3x) dx (Q46)
                const c = rnd(2, 8), d = rnd(2, 5), k = rnd(2, 6), b = rnz(-5, 5);
                const isSin = rnd(0, 1) === 1;
                const fnName = isSin ? 'sin' : 'cos';
                const outFn = isSin ? 'cos' : 'sin';
                const inF = frac(c, d);
                const outF = frac(isSin ? -c : c, d);
                const uTex = b > 0 ? `\\ln(${k}${v}) + ${b}` : `\\ln(${k}${v}) - ${Math.abs(b)}`;
                const uExpr = `(log(${k}*${v}) + ${b})`;
                const expr = `(${c}*${fnName}(${uExpr})/(${d}*${v}))`;
                const tex = `\\frac{${fmtCoeff(c)}\\${fnName}(${uTex})}{${d}${v}}`;
                const antiExpr = `(${fracToExpr(outF)}*${outFn}(${uExpr}))`;
                const antiTex = `${fmtFracBody(outF, `\\${outFn}(${uTex})`)} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = \\frac{${k}}{${k}${v}}\\,d${v} = \\frac{1}{${v}}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = ${v}\\,du $. Substitute: $ \\int \\frac{${fmtCoeff(c)}\\${fnName}(u)}{${d}${v}} \\cdot (${v}\\,du) $ (cancel $ ${v} $).`,
                    `Integrate: $ \\int ${fmtFracBody(inF, `\\${fnName}(u)`)}\\,du = ${fmtFracBody(outF, `\\${outFn}(u)`)} + C $`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'sum_two_usub') {
                // e.g. int 5 sin(x)cos(x) - ln(x)/(2x) dx (Q48)
                const a = rnz(2, 6), d = rnd(2, 4);
                const F1 = frac(a, 2), F2 = frac(-1, 2 * d);
                const expr = `(${a}*sin(${v})*cos(${v}) - log(${v})/(${d}*${v}))`;
                const tex = `${a}\\sin(${v})\\cos(${v}) - \\frac{\\ln(${v})}{${d}${v}}`;
                const antiExpr = `(${fracToExpr(F1)}*sin(${v})^2 + ${fracToExpr(F2)}*(log(${v}))^2)`;
                const antiTex = `${fmtFracBody(F1, `\\sin^{2}(${v})`)} ${joinSignedTerms([fmtTermTex(F2, `\\ln^{2}(${v})`)])} + C`;
                const steps = [
                    `Split into two separate U-substitutions: $ \\int ${a}\\sin(${v})\\cos(${v})\\,d${v} - \\int \\frac{\\ln(${v})}{${d}${v}}\\,d${v} $.`,
                    `First term: let $ u = \\sin(${v}) $, $ du = \\cos(${v})\\,d${v} $ ($ d${v} = \\frac{du}{\\cos(${v})} $): $ \\int ${a}u\\,du = ${fmtFracBody(F1, 'u^{2}')} = ${fmtFracBody(F1, `\\sin^{2}(${v})`)} $.`,
                    `Second term: let $ w = \\ln(${v}) $, $ dw = \\frac{1}{${v}}\\,d${v} $ ($ d${v} = ${v}\\,dw $): $ -\\int \\frac{w}{${d}}\\,dw = ${fmtFracBody(F2, 'w^{2}')} = ${fmtFracBody(F2, `\\ln^{2}(${v})`)} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'double_usub_exp_trig') {
                // e.g. int e^(2x) cos(e^(2x) + 3) / sin^4(e^(2x) + 3) dx (Q42)
                const k = rnd(1, 2), b = rnd(1, 5), n = rnd(2, 4);
                const newPow = -(n - 1);
                const F = frac(1, k * newPow);
                const kTex = k === 1 ? v : `${k}${v}`;
                const innerTex = `e^{${kTex}} + ${b}`;
                const innerExpr = `(e^(${k}*${v}) + ${b})`;
                const expr = `(e^(${k}*${v})*cos(${innerExpr})/(sin(${innerExpr}))^${n})`;
                const tex = `\\frac{e^{${kTex}}\\cos(${innerTex})}{\\sin^{${n}}(${innerTex})}`;
                const antiExpr = `(${fracToExpr(F)}*(sin(${innerExpr}))^(${newPow}))`;
                const antiTex = `-${fracToTex(frac(1, k * (n - 1)))}\\frac{1}{\\sin^{${n - 1}}(${innerTex})} + C`;
                const steps = [
                    `Let $ u = \\sin(${innerTex}) $. By the Chain Rule, $ du = ${fmtCoeff(k)}e^{${kTex}}\\cos(${innerTex})\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${fmtCoeff(k)}e^{${kTex}}\\cos(${innerTex})} $. Substitute and cancel $ e^{${kTex}}\\cos(${innerTex}) $: $ \\int ${fmtFracBody(frac(1, k), `u^{-${n}}`)}\\,du $.`,
                    `Integrate: $ ${fmtFracBody(F, `u^{${newPow}}`)} + C $.`,
                    `Substitute back $ u = \\sin(${innerTex}) $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'backsub_rad') {
                // e.g. int x / (7 * cbrt(4x + 1)) dx (Q50)
                const d = rnd(2, 7), k = rnd(2, 4), b = rnd(1, 4);
                // u = kx + b => x = (u - b)/k, dx = du/k
                // int (1/d) * ((u - b)/k) * u^(-1/3) * (du/k) = (1/(d*k^2)) int (u^(2/3) - b u^(-1/3)) du
                // = (1/(d*k^2)) * ((3/5) u^(5/3) - (3b/2) u^(2/3)) + C
                const F1 = frac(3, 5 * d * k * k);
                const F2 = frac(-3 * b, 2 * d * k * k);
                const uTex = `${k}${v} + ${b}`;
                const uExpr = `(${k}*${v} + ${b})`;
                const expr = `(${v}/(${d}*(${uExpr})^(1/3)))`;
                const tex = `\\frac{${v}}{${d}\\sqrt[3]{${uTex}}}`;
                const antiExpr = `(${fracToExpr(F1)}*(${uExpr})^(5/3) + ${fracToExpr(F2)}*(${uExpr})^(2/3))`;
                const antiTex = `${joinSignedTerms([fmtTermTex(F1, `(${uTex})^{5/3}`), fmtTermTex(F2, `(${uTex})^{2/3}`)])} + C`;
                const steps = [
                    `Let $ u = ${uTex} $, so $ du = ${k}\\,d${v} $ ($ d${v} = \\frac{du}{${k}} $) and back-substitute $ ${v} = \\frac{u - ${b}}{${k}} $.`,
                    `Substitute into the integral: $ \\int \\frac{u - ${b}}{${d * k}\\,u^{1/3}} \\cdot \\frac{du}{${k}} = \\frac{1}{${d * k * k}}\\int \\left(u^{2/3} - ${b}u^{-1/3}\\right)\\,du $.`,
                    `Integrate: $ \\frac{1}{${d * k * k}}\\left(\\frac{3}{5}u^{5/3} - \\frac{${3 * b}}{2}u^{2/3}\\right) + C = ${joinSignedTerms([fmtTermTex(F1, 'u^{5/3}'), fmtTermTex(F2, 'u^{2/3}')])} + C $.`,
                    `Substitute back $ u = ${uTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            // log_pow: a * (ln(x))^n / x
            const n = rnd(2, 4), a = rnz(-4, 4);
            const F = frac(a, n + 1);
            const aPrefix = fmtCoeff(a);
            const expr = `(${a}*(log(${v}))^${n}/${v})`;
            const tex = `\\frac{${aPrefix}\\ln^{${n}}(${v})}{${v}}`;
            const antiExpr = `(${fracToExpr(F)}*(log(${v}))^${n + 1})`;
            const antiTex = `${fmtFracBody(F, `\\ln^{${n + 1}}(${v})`)} + C`;
            const steps = [
                `Let $ u = \\ln(${v}) $, so $ du = \\frac{1}{${v}}\\,d${v} $.`,
                `Solve for $ d${v} $: $ d${v} = ${v}\\,du $. Substitute: $ \\int \\frac{${aPrefix}u^{${n}}}{${v}} \\cdot (${v}\\,du) $ (cancel $ ${v} $).`,
                `Simplify and integrate: $ \\int ${aPrefix}u^{${n}}\\,du = ${fmtFracBody(F, `u^{${n + 1}}`)} + C $`,
                `Substitute back $ u = \\ln(${v}) $`,
                `Final Answer: $ ${antiTex} $`
            ];
            return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
        }
    },
    parts: {
        generate: (v, diff) => {
            const patterns = diff === 'easy'
                ? ['x_exp', 'x_trig', 'ln_x', 'xk_lnx']
                : (diff === 'medium'
                    ? ['x_exp', 'x_trig', 'xk_lnx', 'ln_over_xk', 'x_over_ekx']
                    : (diff === 'hard'
                        ? ['x2_exp', 'x2_trig', 'x2_over_ekx', 'sum_times_ln', 'ln_over_fracpow']
                        : ['x2_exp', 'x2_trig', 'x2_over_ekx', 'x_trig_frac']));
            const pat = patterns[rnd(0, patterns.length - 1)];

            if (pat === 'sum_times_ln') {
                // e.g. int (x^5 - sqrt(x)) ln(5x) dx
                const a = rnz(-4, 4), b = rnz(-4, 4), n = rnd(2, 5), k = rnd(2, 6);
                const argTex = `${k}${v}`;
                const argExpr = `(${k}*${v})`;
                const C1 = frac(a, n + 1);
                const C2 = frac(2 * b, 3);
                const D1 = frac(-a, (n + 1) * (n + 1));
                const D2 = frac(-4 * b, 9);
                const sumTex = joinSignedTerms([fmtTermTex(frac(a), powTex(v, n)), fmtTermTex(frac(b), `\\sqrt{${v}}`)]);
                const expr = `((${a}*${v}^${n} + ${b}*sqrt(${v}))*log(${argExpr}))`;
                const tex = `\\left(${sumTex}\\right)\\ln(${argTex})`;
                const antiExpr = `(${fracToExpr(C1)}*${v}^${n + 1}*log(${argExpr}) + ${fracToExpr(C2)}*${v}^(3/2)*log(${argExpr}) + ${fracToExpr(D1)}*${v}^${n + 1} + ${fracToExpr(D2)}*${v}^(3/2))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${powTex(v, n + 1)}\\ln(${argTex})`),
                    fmtTermTex(C2, `${powTex(v, 3, 2)}\\ln(${argTex})`),
                    fmtTermTex(D1, powTex(v, n + 1)),
                    fmtTermTex(D2, powTex(v, 3, 2))
                ]) + ' + C';
                const uTex = `\\ln(${argTex})`;
                const duTex = `\\frac{${k}}{${argTex}}\\,d${v} = \\frac{1}{${v}}\\,d${v}`;
                const dvTex = `\\left(${sumTex}\\right)\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(C1, powTex(v, n + 1)), fmtTermTex(C2, powTex(v, 3, 2))]);
                const vduTex = joinSignedTerms([fmtTermTex(C1, powTex(v, n)), fmtTermTex(C2, `\\sqrt{${v}}`)]);
                const steps = [
                    `Rewrite $ \\sqrt{${v}} = ${v}^{1/2} $ and use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute into $ uv - \\int v\\,du $: $ \\left(${vTex}\\right)\\ln(${argTex}) - \\int \\left(${vduTex}\\right)\\,d${v} $`,
                    `Integrate each remaining power term and combine.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, shape: 'sum_times_ln' };
            }

            if (pat === 'ln_over_fracpow') {
                // e.g. int ln(2x) / (3 x^5 sqrt(x)) dx
                const a = [-2, -1, 1, 2][rnd(0, 3)];
                const d = rnd(1, 4);
                const k = rnd(2, 5);
                const n = rnd(2, 5);
                const m = 2 * n - 1; // new exponent is -m/2
                const numExp = 2 * n + 1;
                const argTex = `${k}${v}`;
                const argExpr = `(${k}*${v})`;
                const inF = frac(a, d);
                const C1 = frac(-2 * a, d * m);
                const C2 = frac(-4 * a, d * m * m);
                const expr = `((${a}*log(${argExpr}))/(${d}*${v}^${n}*sqrt(${v})))`;
                const aPre = a === 1 ? '' : (a === -1 ? '-' : `${a}`);
                const dPre = d === 1 ? '' : `${d}`;
                const tex = `\\frac{${aPre}\\ln(${argTex})}{${dPre}${v}^{${n}}\\sqrt{${v}}}`;
                const antiExpr = `(${fracToExpr(C1)}*${v}^(-${m}/2)*log(${argExpr}) + ${fracToExpr(C2)}*${v}^(-${m}/2))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{-${m}/2}\\ln(${argTex})`),
                    fmtTermTex(C2, `${v}^{-${m}/2}`)
                ]) + ' + C';
                const uTex = `\\ln(${argTex})`;
                const duTex = `\\frac{1}{${v}}\\,d${v}`;
                const dvTex = `${joinSignedTerms([fmtTermTex(inF, `${v}^{-${numExp}/2}`)])}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(C1, `${v}^{-${m}/2}`)]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${v}^{-${m}/2}\\ln(${argTex})`)]);
                const remSign = C1.n >= 0 ? '-' : '+';
                const c1Abs = frac(Math.abs(C1.n), C1.d);
                const remDone = joinSignedTerms([fmtTermTex(C2, `${v}^{-${m}/2}`)]);
                const steps = [
                    `Combine the denominator powers: $ ${v}^{${n}}\\sqrt{${v}} = ${v}^{${numExp}/2} $, so rewrite as $ \\int ${joinSignedTerms([fmtTermTex(inF, `${v}^{-${numExp}/2}\\ln(${argTex})`)])}\\,d${v} $.`,
                    `Use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute: $ ${uvTex} ${remSign} \\int ${joinSignedTerms([fmtTermTex(c1Abs, `${v}^{-${numExp}/2}`)])}\\,d${v} $`,
                    `Integrate the remaining power term: $ ${remSign} \\int ${joinSignedTerms([fmtTermTex(c1Abs, `${v}^{-${numExp}/2}`)])}\\,d${v} = ${remDone} + C $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, shape: 'ln_over_fracpow' };
            }

            if (pat === 'ln_over_xk') {
                // e.g. int (-4 ln(x)) / x^3 dx (Q15)
                const a = rnz(-6, 6), n = rnd(2, 5);
                const newPow = -(n - 1);
                const C1 = frac(a, newPow);
                const C2 = frac(-a, newPow * newPow);
                const expr = `(${a}*log(${v})/${v}^${n})`;
                const tex = `\\frac{${a === 1 ? '' : (a === -1 ? '-' : a)}\\ln(${v})}{${v}^{${n}}}`;
                const antiExpr = `(${fracToExpr(C1)}*${v}^(${newPow})*log(${v}) + ${fracToExpr(C2)}*${v}^(${newPow}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{${newPow}}\\ln(${v})`),
                    fmtTermTex(C2, `${v}^{${newPow}}`)
                ]) + ' + C';
                const uTex = `\\ln(${v})`;
                const duTex = `\\frac{1}{${v}}\\,d${v}`;
                const dvTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}${v}^{-${n}}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(C1, `${v}^{${newPow}}`)]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${v}^{${newPow}}\\ln(${v})`)]);
                const remSign = C1.n >= 0 ? '-' : '+';
                const c1Abs = frac(Math.abs(C1.n), C1.d);
                const remDone = joinSignedTerms([fmtTermTex(C2, `${v}^{${newPow}}`)]);
                const steps = [
                    `Rewrite the denominator with a negative exponent: $ \\int ${a === 1 ? '' : (a === -1 ? '-' : a)}${v}^{-${n}}\\ln(${v})\\,d${v} $.`,
                    `Use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute: $ ${uvTex} ${remSign} \\int ${joinSignedTerms([fmtTermTex(c1Abs, `${v}^{${newPow}}`)])} \\cdot \\frac{1}{${v}}\\,d${v} = ${uvTex} ${remSign} \\int ${joinSignedTerms([fmtTermTex(c1Abs, `${v}^{-${n}}`)])}\\,d${v} $`,
                    `Integrate the remaining term: $ ${remSign} \\int ${joinSignedTerms([fmtTermTex(c1Abs, `${v}^{-${n}}`)])}\\,d${v} = ${remDone} + C $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'x_over_ekx') {
                // e.g. int x / (2 e^(4x)) dx (Q30)
                const d = rnd(1, 4), k = rnd(2, 5);
                const aF = frac(1, d);
                const C1 = frac(-1, d * k);
                const C2 = frac(-1, d * k * k);
                const expr = `(${v}/(${d}*e^(${k}*${v})))`;
                const tex = `\\frac{${v}}{${d === 1 ? '' : d}e^{${k}${v}}}`;
                const antiExpr = `(${fracToExpr(C1)}*${v}*e^(-${k}*${v}) + ${fracToExpr(C2)}*e^(-${k}*${v}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}e^{-${k}${v}}`),
                    fmtTermTex(C2, `e^{-${k}${v}}`)
                ]) + ' + C';
                const uTex = joinSignedTerms([fmtTermTex(aF, v)]);
                const duTex = `${joinSignedTerms([fmtTermTex(aF, '')])}\\,d${v}`;
                const dvTex = `e^{-${k}${v}}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(frac(-1, k), `e^{-${k}${v}}`)]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${v}e^{-${k}${v}}`)]);
                const remAbs = joinSignedTerms([fmtTermTex(frac(1, d * k), `e^{-${k}${v}}`)]);
                const steps = [
                    `Rewrite with a negative exponent: $ \\int ${uTex}e^{-${k}${v}}\\,d${v} $.`,
                    `Use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute: $ ${uvTex} + \\int ${remAbs}\\,d${v} $`,
                    `Integrate: $ ${uvTex} ${joinSignedTerms([fmtTermTex(C2, `e^{-${k}${v}}`)])} + C $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'x_trig_frac') {
                // e.g. int -2x cos(x/3) dx (Q23)
                const a = rnz(-4, 4), q = rnd(2, 4);
                const isSin = rnd(0, 1) === 1;
                const fnName = isSin ? 'sin' : 'cos';
                const f1 = isSin ? 'cos' : 'sin';
                const f2 = isSin ? 'sin' : 'cos';
                // int a x cos(x/q) = a q x sin(x/q) + a q^2 cos(x/q)
                // int a x sin(x/q) = -a q x cos(x/q) + a q^2 sin(x/q)
                const C1 = frac(isSin ? -a * q : a * q);
                const C2 = frac(a * q * q);
                const argTex = `\\frac{${v}}{${q}}`;
                const argExpr = `(${v}/${q})`;
                const expr = `(${a}*${v}*${fnName}(${argExpr}))`;
                const tex = `${a === 1 ? '' : (a === -1 ? '-' : a)}${v}\\${fnName}\\left(${argTex}\\right)`;
                const antiExpr = `(${fracToExpr(C1)}*${v}*${f1}(${argExpr}) + ${fracToExpr(C2)}*${f2}(${argExpr}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}\\${f1}\\left(${argTex}\\right)`),
                    fmtTermTex(C2, `\\${f2}\\left(${argTex}\\right)`)
                ]) + ' + C';
                const uTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const duTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const dvTex = `\\${fnName}\\left(${argTex}\\right)\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(frac(isSin ? -q : q), `\\${f1}\\left(${argTex}\\right)`)]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${v}\\${f1}\\left(${argTex}\\right)`)]);
                const remSign = C1.n >= 0 ? '-' : '+';
                const remAbs = joinSignedTerms([fmtTermTex(frac(Math.abs(C1.n)), `\\${f1}\\left(${argTex}\\right)`)]);
                const steps = [
                    `Use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $). Note that integrating $ \\${fnName}(${argTex}) $ multiplies by $ ${q} $:${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute: $ ${uvTex} ${remSign} \\int ${remAbs}\\,d${v} $`,
                    `Integrate the remaining term (multiplying by $ ${q} $ again).`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'x2_over_ekx') {
                // e.g. int x^2 / e^x dx (Q49) on hard; int x^2 / e^(kx) dx (k >= 2) on very hard
                const k = diff === 'hard' ? 1 : rnd(2, 3);
                const kTex = k === 1 ? v : `${k}${v}`;
                const C1 = frac(-1, k), C2 = frac(-2, k * k), C3 = frac(-2, k * k * k);
                const expr = `(${v}^2/e^(${k}*${v}))`;
                const tex = `\\frac{${v}^{2}}{e^{${kTex}}}`;
                const antiExpr = `(${fracToExpr(C1)}*${v}^2*e^(-${k}*${v}) + ${fracToExpr(C2)}*${v}*e^(-${k}*${v}) + ${fracToExpr(C3)}*e^(-${k}*${v}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{2}e^{-${kTex}}`),
                    fmtTermTex(C2, `${v}e^{-${kTex}}`),
                    fmtTermTex(C3, `e^{-${kTex}}`)
                ]) + ' + C';
                const v1 = joinSignedTerms([fmtTermTex(frac(-1, k), `e^{-${kTex}}`)]);
                const u2 = joinSignedTerms([fmtTermTex(frac(2, k), v)]);
                const du2 = `${joinSignedTerms([fmtTermTex(frac(2, k), '')])}\\,d${v}`;
                const steps = [
                    `Rewrite as $ \\int ${v}^{2}e^{-${kTex}}\\,d${v} $ and apply Integration by Parts twice.`,
                    `Round 1 setup:${ibpTable(`${v}^{2}`, `2${v}\\,d${v}`, `e^{-${kTex}}\\,d${v}`, v1)}`,
                    `After Round 1: $ ${joinSignedTerms([fmtTermTex(C1, `${v}^{2}e^{-${kTex}}`)])} + \\int ${u2}e^{-${kTex}}\\,d${v} $`,
                    `Round 2 setup:${ibpTable(u2, du2, `e^{-${kTex}}\\,d${v}`, v1)}`,
                    `After Round 2: $ ${joinSignedTerms([fmtTermTex(C2, `${v}e^{-${kTex}}`)])} ${joinSignedTerms([fmtTermTex(C3, `e^{-${kTex}}`)])} + C $. Combine with Round 1.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'x_exp') {
                const a = rnz(-4, 4);
                const k = diff === 'easy' ? 1 : [-4, -3, -2, 2, 3, 4][rnd(0, 5)];
                const kTex = k === 1 ? v : `${k}${v}`;
                const kExpr = k === 1 ? v : `(${k}*${v})`;
                const C1 = frac(a, k), C2 = frac(-a, k * k);
                const expr = `(${a}*${v}*e^(${kExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `${v} e^{${kTex}}`)]);
                const antiExpr = `(${fracToExpr(C1)}*${v}*e^(${kExpr}) + ${fracToExpr(C2)}*e^(${kExpr}))`;
                const antiTex = joinSignedTerms([fmtTermTex(C1, `${v} e^{${kTex}}`), fmtTermTex(C2, `e^{${kTex}}`)]) + ' + C';
                const uTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const duTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const dvTex = `e^{${kTex}}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(frac(1, k), `e^{${kTex}}`)]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${v} e^{${kTex}}`)]);
                const vduCoeff = frac(a, k);
                const remIntSign = vduCoeff.n >= 0 ? '-' : '+';
                const remIntAbs = joinSignedTerms([fmtTermTex(frac(Math.abs(vduCoeff.n), vduCoeff.d), `e^{${kTex}}`)]);
                const remDone = joinSignedTerms([fmtTermTex(C2, `e^{${kTex}}`)]);
                const steps = [
                    `Use Integration by Parts: $ \\int u\\,dv = uv - \\int v\\,du $.`,
                    `Choose $ u $ and $ dv $, then differentiate $ u $ and integrate $ dv $:${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute into $ uv - \\int v\\,du $: $ ${uvTex} ${remIntSign} \\int ${remIntAbs}\\,d${v} $`,
                    `Integrate the remaining term: $ ${remIntSign} \\int ${remIntAbs}\\,d${v} = ${remDone} + C $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'x_trig') {
                const a = rnz(-4, 4);
                const k = diff === 'easy' ? 1 : rnd(2, 4);
                const isSin = rnd(0, 1) === 1;
                const kTex = k === 1 ? v : `${k}${v}`;
                const kExpr = k === 1 ? v : `(${k}*${v})`;
                const expr = `(${a}*${v}*${isSin ? 'sin' : 'cos'}(${kExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `${v}\\${isSin ? 'sin' : 'cos'}(${kTex})`)]);
                // int a*x*sin(kx) = -(a/k)x cos(kx) + (a/k^2) sin(kx)
                // int a*x*cos(kx) = (a/k)x sin(kx) + (a/k^2) cos(kx)
                const C1 = frac(isSin ? -a : a, k);
                const C2 = frac(a, k * k);
                const f1 = isSin ? 'cos' : 'sin';
                const f2 = isSin ? 'sin' : 'cos';
                const antiExpr = `(${fracToExpr(C1)}*${v}*${f1}(${kExpr}) + ${fracToExpr(C2)}*${f2}(${kExpr}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}\\${f1}(${kTex})`),
                    fmtTermTex(C2, `\\${f2}(${kTex})`)
                ]) + ' + C';
                const uTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const duTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const dvTex = `\\${isSin ? 'sin' : 'cos'}(${kTex})\\,d${v}`;
                const vCoeff = frac(isSin ? -1 : 1, k);
                const vTex = joinSignedTerms([fmtTermTex(vCoeff, `\\${f1}(${kTex})`)]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${v}\\${f1}(${kTex})`)]);
                const remIntSign = C1.n >= 0 ? '-' : '+';
                const remIntAbs = joinSignedTerms([fmtTermTex(frac(Math.abs(C1.n), C1.d), `\\${f1}(${kTex})`)]);
                const remDone = joinSignedTerms([fmtTermTex(C2, `\\${f2}(${kTex})`)]);
                const steps = [
                    `Use Integration by Parts: $ \\int u\\,dv = uv - \\int v\\,du $.`,
                    `Choose $ u $ and $ dv $, then differentiate $ u $ and integrate $ dv $:${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute into $ uv - \\int v\\,du $: $ ${uvTex} ${remIntSign} \\int ${remIntAbs}\\,d${v} $`,
                    `Integrate the remaining trig term: $ ${remIntSign} \\int ${remIntAbs}\\,d${v} = ${remDone} + C $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'ln_x') {
                const a = rnz(-5, 5);
                const expr = `(${a}*log(${v}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `\\ln(${v})`)]);
                const antiExpr = `(${a}*${v}*log(${v}) - ${a}*${v})`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(a), `${v}\\ln(${v})`),
                    fmtTermTex(frac(-a), v)
                ]) + ' + C';
                const uTex = `\\ln(${v})`;
                const duTex = `\\frac{1}{${v}}\\,d${v}`;
                const dvTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const uvTex = joinSignedTerms([fmtTermTex(frac(a), `${v}\\ln(${v})`)]);
                const remIntSign = a >= 0 ? '-' : '+';
                const aAbs = Math.abs(a);
                const steps = [
                    `Use Integration by Parts: $ \\int u\\,dv = uv - \\int v\\,du $.`,
                    `Choose $ u $ and $ dv $, then differentiate $ u $ and integrate $ dv $:${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute into $ uv - \\int v\\,du $: $ ${uvTex} ${remIntSign} \\int ${aAbs === 1 ? v : `${aAbs}${v}`} \\cdot \\frac{1}{${v}}\\,d${v} = ${uvTex} ${remIntSign} \\int ${aAbs === 1 ? '' : aAbs}\\,d${v} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'xk_lnx') {
                // Covers Q3 (3x ln x), Q18 (x ln(6x)), Q25 (-3x ln(3x)), Q32 (8/3 x ln(2x)), Q33 (2/3 x^6 ln x)
                const a = rnz(-6, 6);
                const d = (diff === 'easy' || rnd(0, 1) === 0) ? 1 : rnd(2, 4);
                const n = diff === 'easy' ? 1 : rnd(1, 5);
                const k = (diff === 'easy' || rnd(0, 1) === 0) ? 1 : rnd(2, 6);
                const inF = frac(a, d);
                const C1 = frac(a, d * (n + 1));
                const C2 = frac(-a, d * (n + 1) * (n + 1));
                const argTex = k === 1 ? v : `${k}${v}`;
                const argExpr = k === 1 ? v : `(${k}*${v})`;
                const expr = `(${fracToExpr(inF)}*${v}^${n}*log(${argExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(inF, `${powTex(v, n)}\\ln(${argTex})`)]);
                const antiExpr = `(${fracToExpr(C1)}*${v}^${n + 1}*log(${argExpr}) + ${fracToExpr(C2)}*${v}^${n + 1})`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${powTex(v, n + 1)}\\ln(${argTex})`),
                    fmtTermTex(C2, powTex(v, n + 1))
                ]) + ' + C';
                const uTex = `\\ln(${argTex})`;
                const duTex = k === 1 ? `\\frac{1}{${v}}\\,d${v}` : `\\frac{${k}}{${k}${v}}\\,d${v} = \\frac{1}{${v}}\\,d${v}`;
                const dvTex = `${joinSignedTerms([fmtTermTex(inF, powTex(v, n))])}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(C1, powTex(v, n + 1))]);
                const uvTex = joinSignedTerms([fmtTermTex(C1, `${powTex(v, n + 1)}\\ln(${argTex})`)]);
                const remIntSign = C1.n >= 0 ? '-' : '+';
                const c1Abs = frac(Math.abs(C1.n), C1.d);
                const vAbsTex = joinSignedTerms([fmtTermTex(c1Abs, powTex(v, n + 1))]);
                const vduSimpTex = joinSignedTerms([fmtTermTex(c1Abs, powTex(v, n))]);
                const remDone = joinSignedTerms([fmtTermTex(C2, powTex(v, n + 1))]);
                const steps = [
                    `Use Integration by Parts: $ \\int u\\,dv = uv - \\int v\\,du $.`,
                    `Choose $ u $ and $ dv $, then differentiate $ u $ and integrate $ dv $:${ibpTable(uTex, duTex, dvTex, vTex)}`,
                    `Substitute into $ uv - \\int v\\,du $: $ ${uvTex} ${remIntSign} \\int ${vAbsTex} \\cdot \\frac{1}{${v}}\\,d${v} = ${uvTex} ${remIntSign} \\int ${vduSimpTex}\\,d${v} $`,
                    `Integrate the remaining term: $ ${remIntSign} \\int ${vduSimpTex}\\,d${v} = ${remDone} + C $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            if (pat === 'x2_exp') {
                const a = rnz(-3, 3), k = diff === 'hard' ? 1 : rnd(2, 3);
                const kTex = k === 1 ? v : `${k}${v}`;
                const kExpr = k === 1 ? v : `(${k}*${v})`;
                const C1 = frac(a, k), C2 = frac(-2 * a, k * k), C3 = frac(2 * a, k * k * k);
                const expr = `(${a}*${v}^2*e^(${kExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `${v}^{2} e^{${kTex}}`)]);
                const antiExpr = `(${fracToExpr(C1)}*${v}^2*e^(${kExpr}) + ${fracToExpr(C2)}*${v}*e^(${kExpr}) + ${fracToExpr(C3)}*e^(${kExpr}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{2} e^{${kTex}}`),
                    fmtTermTex(C2, `${v} e^{${kTex}}`),
                    fmtTermTex(C3, `e^{${kTex}}`)
                ]) + ' + C';
                const u1 = joinSignedTerms([fmtTermTex(frac(a), `${v}^{2}`)]);
                const du1 = `${joinSignedTerms([fmtTermTex(frac(2 * a), v)])}\\,d${v}`;
                const dv1 = `e^{${kTex}}\\,d${v}`;
                const v1 = joinSignedTerms([fmtTermTex(frac(1, k), `e^{${kTex}}`)]);
                const uv1 = joinSignedTerms([fmtTermTex(C1, `${v}^{2} e^{${kTex}}`)]);
                const r1Coeff = frac(2 * a, k);
                const r1Sign = r1Coeff.n >= 0 ? '-' : '+';
                const r1AbsCoeff = frac(Math.abs(r1Coeff.n), r1Coeff.d);
                const u2 = joinSignedTerms([fmtTermTex(r1AbsCoeff, v)]);
                const du2 = `${joinSignedTerms([fmtTermTex(r1AbsCoeff, '')])}\\,d${v}`;
                const r2Uv = joinSignedTerms([fmtTermTex(frac(Math.abs(C2.n), C2.d), `${v} e^{${kTex}}`)]);
                const r2Rem = joinSignedTerms([fmtTermTex(frac(Math.abs(C3.n), C3.d), `e^{${kTex}}`)]);
                const steps = [
                    `Apply Integration by Parts twice using $ \\int u\\,dv = uv - \\int v\\,du $.`,
                    `Round 1 setup:${ibpTable(u1, du1, dv1, v1)}`,
                    `After Round 1: $ ${uv1} ${r1Sign} \\int ${u2} e^{${kTex}}\\,d${v} $`,
                    `Round 2 setup for $ \\int ${u2} e^{${kTex}}\\,d${v} $:${ibpTable(u2, du2, dv1, v1)}`,
                    `After Round 2: $ \\int ${u2} e^{${kTex}}\\,d${v} = ${r2Uv} - ${r2Rem} $. Substitute back into Round 1 and distribute the $ ${r1Sign} $ sign.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
            }

            // x2_trig: a x^2 sin(kx) or cos(kx)
            const a = rnz(-3, 3), k = diff === 'hard' ? 1 : rnd(2, 3);
            const isSin = rnd(0, 1) === 1;
            const kTex = k === 1 ? v : `${k}${v}`;
            const kExpr = k === 1 ? v : `(${k}*${v})`;
            // int x^2 sin(kx) = -x^2 cos(kx)/k + 2x sin(kx)/k^2 + 2 cos(kx)/k^3
            // int x^2 cos(kx) =  x^2 sin(kx)/k + 2x cos(kx)/k^2 - 2 sin(kx)/k^3
            const C1 = frac(isSin ? -a : a, k);
            const C2 = frac(2 * a, k * k);
            const C3 = frac(isSin ? 2 * a : -2 * a, k * k * k);
            const f1 = isSin ? 'cos' : 'sin';
            const f2 = isSin ? 'sin' : 'cos';
            const expr = `(${a}*${v}^2*${isSin ? 'sin' : 'cos'}(${kExpr}))`;
            const tex = joinSignedTerms([fmtTermTex(frac(a), `${v}^{2}\\${isSin ? 'sin' : 'cos'}(${kTex})`)]);
            const antiExpr = `(${fracToExpr(C1)}*${v}^2*${f1}(${kExpr}) + ${fracToExpr(C2)}*${v}*${f2}(${kExpr}) + ${fracToExpr(C3)}*${f1}(${kExpr}))`;
            const antiTex = joinSignedTerms([
                fmtTermTex(C1, `${v}^{2}\\${f1}(${kTex})`),
                fmtTermTex(C2, `${v}\\${f2}(${kTex})`),
                fmtTermTex(C3, `\\${f1}(${kTex})`)
            ]) + ' + C';
            const u1 = joinSignedTerms([fmtTermTex(frac(a), `${v}^{2}`)]);
            const du1 = `${joinSignedTerms([fmtTermTex(frac(2 * a), v)])}\\,d${v}`;
            const dv1 = `\\${isSin ? 'sin' : 'cos'}(${kTex})\\,d${v}`;
            const v1 = joinSignedTerms([fmtTermTex(frac(isSin ? -1 : 1, k), `\\${f1}(${kTex})`)]);
            const uv1 = joinSignedTerms([fmtTermTex(C1, `${v}^{2}\\${f1}(${kTex})`)]);
            const r1Coeff = frac(isSin ? -2 * a : 2 * a, k); // coeff of int x f1(kx) inside - int v du
            const r1Sign = r1Coeff.n >= 0 ? '-' : '+';
            const r1AbsCoeff = frac(Math.abs(r1Coeff.n), r1Coeff.d);
            const u2 = joinSignedTerms([fmtTermTex(r1AbsCoeff, v)]);
            const du2 = `${joinSignedTerms([fmtTermTex(r1AbsCoeff, '')])}\\,d${v}`;
            const dv2 = `\\${f1}(${kTex})\\,d${v}`;
            const v2 = joinSignedTerms([fmtTermTex(frac(isSin ? 1 : -1, k), `\\${f2}(${kTex})`)]);
            const steps = [
                `Apply Integration by Parts twice using $ \\int u\\,dv = uv - \\int v\\,du $.`,
                `Round 1 setup:${ibpTable(u1, du1, dv1, v1)}`,
                `After Round 1: $ ${uv1} ${r1Sign} \\int ${u2}\\${f1}(${kTex})\\,d${v} $`,
                `Round 2 setup for $ \\int ${u2}\\${f1}(${kTex})\\,d${v} $:${ibpTable(u2, du2, dv2, v2)}`,
                `Combine Round 2 back into Round 1 and integrate the final $ \\${f2}(${kTex}) $ term.`,
                `Final Answer: $ ${antiTex} $`
            ];
            return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
        }
    },

    definite: {
        generate: (v, diff) => {
            let types;
            if (diff === 'easy') {
                types = ['poly', 'poly', 'trig', 'exp'];
            } else if (diff === 'medium') {
                types = ['poly', 'exp', 'trig', 'invx', 'def_usub_pow', 'def_usub_exp', 'def_usub_trig'];
            } else if (diff === 'hard') {
                types = ['def_usub_pow', 'def_usub_trig', 'def_parts_exp', 'def_parts_ln'];
            } else {
                types = ['def_both_x3exp', 'def_both_x3sin', 'def_both_esqrt', 'def_parts_exp', 'def_parts_ln'];
            }
            const type = types[rnd(0, types.length - 1)];

            if (type === 'poly') {
                const a = rnz(-4, 4), b = rnz(-5, 5);
                const n = diff === 'easy' ? rnd(1, 2) : rnd(2, 4);
                const lo = diff === 'easy' ? 0 : rnd(-1, 1);
                const hi = rnd(lo + 1, lo + 3);

                const F1 = frac(a, n + 1), F2 = frac(b, 1);
                const valAt = (x) => fracAdd(fracMul(F1, frac(Math.pow(x, n + 1), 1)), fracMul(F2, frac(x, 1)));
                const ansFrac = fracAdd(valAt(hi), frac(-valAt(lo).n, valAt(lo).d));

                const integrandTex = joinSignedTerms([fmtTermTex(frac(a), powTex(v, n)), fmtTermTex(frac(b), '')]);
                const tex = `\\int_{${lo}}^{${hi}} \\left(${integrandTex}\\right)\\,d${v}`;
                const antiTex = joinSignedTerms([fmtTermTex(F1, powTex(v, n + 1)), fmtTermTex(F2, v)]);
                const ansTex = fracToTex(ansFrac);
                const hiTerm1 = fracMul(F1, frac(Math.pow(hi, n + 1), 1));
                const hiTerm2 = fracMul(F2, frac(hi, 1));
                const loTerm1 = fracMul(F1, frac(Math.pow(lo, n + 1), 1));
                const loTerm2 = fracMul(F2, frac(lo, 1));
                const hiValF = valAt(hi), loValF = valAt(lo);
                const subHi = `${fracToTex(F1)}(${hi})^{${n + 1}} ${b >= 0 ? '+' : '-'} ${Math.abs(b)}(${hi})`;
                const subLo = `${fracToTex(F1)}(${lo})^{${n + 1}} ${b >= 0 ? '+' : '-'} ${Math.abs(b)}(${lo})`;
                const steps = [
                    `Find an antiderivative: $ F(${v}) = ${antiTex} $`,
                    `Substitute the limits $ F(${hi}) - F(${lo}) $: $ \\left[${subHi}\\right] - \\left[${subLo}\\right] $`,
                    `Simplify arithmetic: $ \\left(${fracToTex(hiTerm1)} ${hiTerm2.n >= 0 ? '+' : '-'} ${fracToTex(frac(Math.abs(hiTerm2.n), hiTerm2.d))}\\right) - \\left(${fracToTex(loTerm1)} ${loTerm2.n >= 0 ? '+' : '-'} ${fracToTex(frac(Math.abs(loTerm2.n), loTerm2.d))}\\right) = ${fracToTex(hiValF)} - \\left(${fracToTex(loValF)}\\right) $`,
                    `Final Answer: $ ${ansTex} $`
                ];
                return { expr: `def_poly`, tex, antiExpr: fracToExpr(ansFrac), antiTex: ansTex, steps, isDefinite: true };
            }

            if (type === 'exp') {
                const a = rnz(1, 4);
                const b = rnd(2, 4);
                const lo = 0;
                const hiTex = `\\ln(${b})`;
                const val = a * (b - 1);
                const tex = `\\int_{${lo}}^{${hiTex}} ${a === 1 ? '' : a}e^{${v}}\\,d${v}`;
                const steps = [
                    `Find an antiderivative: $ F(${v}) = ${a === 1 ? '' : a}e^{${v}} $`,
                    `Evaluate $ ${a === 1 ? '' : a}e^{\\ln(${b})} - ${a === 1 ? '' : a}e^{0} = ${a}(${b}) - ${a}(1) $`,
                    `Final Answer: $ ${val} $`
                ];
                return { expr: `def_exp`, tex, antiExpr: `${val}`, antiTex: `${val}`, steps, isDefinite: true };
            }

            if (type === 'trig') {
                const a = rnz(-5, 5);
                const isSin = rnd(0, 1) === 1;
                const bounds = [
                    { lo: '0', hi: '\\frac{\\pi}{2}', loVal: 0, hiVal: Math.PI / 2 },
                    { lo: '0', hi: '\\pi', loVal: 0, hiVal: Math.PI }
                ];
                const b = bounds[rnd(0, bounds.length - 1)];
                const evalAnti = (x) => isSin ? -a * Math.cos(x) : a * Math.sin(x);
                const rawAns = Math.round(evalAnti(b.hiVal) - evalAnti(b.loVal));
                const tex = `\\int_{${b.lo}}^{${b.hi}} ${joinSignedTerms([fmtTermTex(frac(a), `\\${isSin ? 'sin' : 'cos'}(${v})`)])}\\,d${v}`;
                const antiTex = joinSignedTerms([fmtTermTex(frac(isSin ? -a : a), `\\${isSin ? 'cos' : 'sin'}(${v})`)]);
                const outFn = isSin ? 'cos' : 'sin';
                const cVal = isSin ? -a : a;
                const fHi = Math.round(evalAnti(b.hiVal));
                const fLo = Math.round(evalAnti(b.loVal));
                const trigHi = isSin ? (b.hi === '\\pi' ? -1 : 0) : (b.hi === '\\pi' ? 0 : 1);
                const trigLo = isSin ? 1 : 0;
                const steps = [
                    `Find an antiderivative: $ F(${v}) = ${antiTex} $`,
                    `Substitute the limits $ F\\left(${b.hi}\\right) - F(${b.lo}) $: $ \\left[${cVal}\\${outFn}\\left(${b.hi}\\right)\\right] - \\left[${cVal}\\${outFn}(${b.lo})\\right] $`,
                    `Evaluate trig values: $ ${cVal}(${trigHi}) - ${cVal}(${trigLo}) = ${fHi} - (${fLo}) $`,
                    `Final Answer: $ ${rawAns} $`
                ];
                return { expr: `def_trig`, tex, antiExpr: `${rawAns}`, antiTex: `${rawAns}`, steps, isDefinite: true };
            }

            if (type === 'invx') {
                const a = rnz(-5, 5), k = rnd(1, 3);
                const hiTex = k === 1 ? 'e' : `e^{${k}}`;
                const val = a * k;
                const tex = `\\int_{1}^{${hiTex}} \\frac{${a}}{${v}}\\,d${v}`;
                const steps = [
                    `Find an antiderivative: $ F(${v}) = ${a === 1 ? '' : (a === -1 ? '-' : a)}\\ln|${v}| $`,
                    `Evaluate $ ${a}\\ln(${hiTex}) - ${a}\\ln(1) = ${a}(${k}) - 0 $`,
                    `Final Answer: $ ${val} $`
                ];
                return { expr: `def_invx`, tex, antiExpr: `${val}`, antiTex: `${val}`, steps, isDefinite: true };
            }

            if (type === 'def_usub_pow') {
                const p = 2, b = rnd(1, 3), n = rnd(2, 3);
                const m = rnz(1, 3) * (n + 1);
                const c = m * p;
                const lo = 0, hi = rnd(1, 2);
                const uLo = b, uHi = hi * hi + b;
                const val = (m / (n + 1)) * (Math.pow(uHi, n + 1) - Math.pow(uLo, n + 1));
                const tex = `\\int_{${lo}}^{${hi}} ${c}${v}\\left(${v}^{2} + ${b}\\right)^{${n}}\\,d${v}`;
                const steps = [
                    `Use U-Substitution with $ u = ${v}^{2} + ${b} $, so $ du = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{2${v}} $. Substitute into the integrand: $ ${c}${v} \\cdot u^{${n}} \\cdot \\frac{du}{2${v}} = ${m}u^{${n}}\\,du $.`,
                    `Change limits: $ ${v} = ${lo} \\implies u = ${uLo} $, and $ ${v} = ${hi} \\implies u = ${uHi} $.`,
                    `Antiderivative: $ \\int_{${uLo}}^{${uHi}} ${m}u^{${n}}\\,du = \\left[${m / (n + 1)}u^{${n + 1}}\\right]_{${uLo}}^{${uHi}} $`,
                    `Substitute limits: $ ${m / (n + 1)}(${uHi})^{${n + 1}} - ${m / (n + 1)}(${uLo})^{${n + 1}} = ${(m / (n + 1)) * Math.pow(uHi, n + 1)} - ${(m / (n + 1)) * Math.pow(uLo, n + 1)} $`,
                    `Final Answer: $ ${val} $`
                ];
                return { expr: `def_usub_pow`, tex, antiExpr: `${val}`, antiTex: `${val}`, steps, isDefinite: true };
            }

            if (type === 'def_usub_exp') {
                const a = rnd(1, 4);
                const tex = `\\int_{0}^{1} ${2 * a}${v} e^{${v}^{2}}\\,d${v}`;
                const ansTex = a === 1 ? 'e - 1' : `${a}e - ${a}`;
                const ansExpr = `${a}*e - ${a}`;
                const aPrefix = a === 1 ? '' : `${a}`;
                const steps = [
                    `Use U-Substitution with $ u = ${v}^{2} $, so $ du = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{2${v}} $. Substitute into the integrand: $ ${2 * a}${v} \\cdot e^{u} \\cdot \\frac{du}{2${v}} = ${aPrefix}e^{u}\\,du $.`,
                    `Limits: $ ${v} = 0 \\implies u = 0 $, $ ${v} = 1 \\implies u = 1 $.`,
                    `Antiderivative & substitute limits: $ \\left[${aPrefix}e^{u}\\right]_{0}^{1} = ${aPrefix}e^{1} - ${a}e^{0} = ${aPrefix}e - ${a}(1) $`,
                    `Final Answer: $ ${ansTex} $`
                ];
                return { expr: `def_usub_exp`, tex, antiExpr: ansExpr, antiTex: ansTex, steps, isDefinite: true };
            }

            if (type === 'def_usub_trig') {
                const n = rnd(2, 4);
                const a = (n + 1) * rnz(1, 3);
                const val = a / (n + 1);
                const tex = `\\int_{0}^{\\frac{\\pi}{2}} ${a}\\sin^{${n}}(${v})\\cos(${v})\\,d${v}`;
                const steps = [
                    `Use U-Substitution with $ u = \\sin(${v}) $, so $ du = \\cos(${v})\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{\\cos(${v})} $. Substitute into the integrand: $ ${a}u^{${n}}\\cos(${v}) \\cdot \\frac{du}{\\cos(${v})} = ${a}u^{${n}}\\,du $.`,
                    `Limits: $ ${v} = 0 \\implies u = 0 $, $ ${v} = \\frac{\\pi}{2} \\implies u = 1 $.`,
                    `Antiderivative: $ \\int_{0}^{1} ${a}u^{${n}}\\,du = \\left[${val}u^{${n + 1}}\\right]_{0}^{1} $`,
                    `Substitute limits: $ ${val}(1)^{${n + 1}} - ${val}(0)^{${n + 1}} = ${val} - 0 $`,
                    `Final Answer: $ ${val} $`
                ];
                return { expr: `def_usub_trig`, tex, antiExpr: `${val}`, antiTex: `${val}`, steps, isDefinite: true };
            }

            if (type === 'def_parts_exp') {
                const a = rnz(1, 5);
                const tex = `\\int_{0}^{1} ${a === 1 ? '' : a}${v} e^{${v}}\\,d${v}`;
                const uTex = a === 1 ? v : `${a}${v}`;
                const duTex = `${a === 1 ? '' : a}\\,d${v}`;
                const aPre = a === 1 ? '' : `${a}`;
                const steps = [
                    `Use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(uTex, duTex, `e^{${v}}\\,d${v}`, `e^{${v}}`)}`,
                    `Substitute: $ ${aPre}${v}e^{${v}} - \\int ${aPre}e^{${v}}\\,d${v} = ${aPre}${v}e^{${v}} - ${aPre}e^{${v}} $`,
                    `Substitute limits $ F(1) - F(0) $: $ \\left(${a}(1)e^{1} - ${a}e^{1}\\right) - \\left(${a}(0)e^{0} - ${a}e^{0}\\right) = (${aPre}e - ${aPre}e) - (0 - ${a}) $`,
                    `Final Answer: $ ${a} $`
                ];
                return { expr: `def_parts_exp`, tex, antiExpr: `${a}`, antiTex: `${a}`, steps, isDefinite: true };
            }

            if (type === 'def_parts_ln') {
                const a = rnz(1, 5);
                const tex = `\\int_{1}^{e} ${a === 1 ? '' : a}\\ln(${v})\\,d${v}`;
                const aPre = a === 1 ? '' : `${a}`;
                const steps = [
                    `Use Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(`\\ln(${v})`, `\\frac{1}{${v}}\\,d${v}`, `${aPre}\\,d${v}`, `${aPre}${v}`)}`,
                    `Substitute: $ ${aPre}${v}\\ln(${v}) - \\int ${aPre}${v} \\cdot \\frac{1}{${v}}\\,d${v} = ${aPre}${v}\\ln(${v}) - ${aPre}${v} $`,
                    `Substitute limits $ F(e) - F(1) $: $ \\left(${aPre}e\\ln(e) - ${aPre}e\\right) - \\left(${a}(1)\\ln(1) - ${a}(1)\\right) = (${aPre}e - ${aPre}e) - (0 - ${a}) $`,
                    `Final Answer: $ ${a} $`
                ];
                return { expr: `def_parts_ln`, tex, antiExpr: `${a}`, antiTex: `${a}`, steps, isDefinite: true };
            }

            if (type === 'def_both_x3exp') {
                // int_0^1 2a x^3 e^(x^2) dx = a (since w = x^2 -> int_0^1 a w e^w dw = a)
                const a = rnz(1, 5);
                const tex = `\\int_{0}^{1} ${2 * a}${v}^{3} e^{${v}^{2}}\\,d${v}`;
                const aPre = a === 1 ? '' : `${a}`;
                const steps = [
                    `First substitute $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $ ($ d${v} = \\frac{dw}{2${v}} $). With limits $ ${v} = 0 \\to 0 $ and $ ${v} = 1 \\to 1 $: $ \\int_{0}^{1} ${aPre}w e^{w}\\,dw $.`,
                    `Apply Integration by Parts:${ibpTable(`${aPre}w`, `${aPre}\\,dw`, `e^{w}\\,dw`, `e^{w}`)}`,
                    `Substitute: $ \\left[${aPre}w e^{w} - ${aPre}e^{w}\\right]_{0}^{1} = \\left[${aPre}(w - 1)e^{w}\\right]_{0}^{1} $.`,
                    `Substitute limits: $ ${a}(1 - 1)e^{1} - ${a}(0 - 1)e^{0} = 0 - (-${a}) = ${a} $`,
                    `Final Answer: $ ${a} $`
                ];
                return { expr: `def_both_x3exp`, tex, antiExpr: `${a}`, antiTex: `${a}`, steps, isDefinite: true };
            }

            if (type === 'def_both_x3sin') {
                // int_0^sqrt(pi) 2a x^3 sin(x^2) dx = a * pi
                const a = rnz(1, 4);
                const tex = `\\int_{0}^{\\sqrt{\\pi}} ${2 * a}${v}^{3}\\sin\\left(${v}^{2}\\right)\\,d${v}`;
                const ansTex = a === 1 ? '\\pi' : `${a}\\pi`;
                const aPre = a === 1 ? '' : `${a}`;
                const steps = [
                    `First substitute $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $ ($ d${v} = \\frac{dw}{2${v}} $). With limits $ 0 \\to 0 $ and $ \\sqrt{\\pi} \\to \\pi $: $ \\int_{0}^{\\pi} ${aPre}w\\sin(w)\\,dw $.`,
                    `Apply Integration by Parts:${ibpTable(`${aPre}w`, `${aPre}\\,dw`, `\\sin(w)\\,dw`, `-\\cos(w)`)}`,
                    `Substitute: $ \\left[-${aPre}w\\cos(w) + ${aPre}\\sin(w)\\right]_{0}^{\\pi} $.`,
                    `Substitute limits: $ \\left(-${aPre}\\pi\\cos(\\pi) + ${aPre}\\sin(\\pi)\\right) - \\left(-${aPre}(0)\\cos(0) + ${aPre}\\sin(0)\\right) = ${aPre}(\\pi + 0) - 0 = ${ansTex} $`,
                    `Final Answer: $ ${ansTex} $`
                ];
                return { expr: `def_both_x3sin`, tex, antiExpr: `${a}*pi`, antiTex: ansTex, steps, isDefinite: true };
            }

            // def_both_esqrt: int_0^1 a e^sqrt(x) dx = 2a
            const a = rnz(1, 4);
            const val = 2 * a;
            const tex = `\\int_{0}^{1} ${a === 1 ? '' : a}e^{\\sqrt{${v}}}\\,d${v}`;
            const steps = [
                `First substitute $ w = \\sqrt{${v}} $ ($ ${v} = w^{2} $, $ d${v} = 2w\\,dw $, limits $ 0 \\to 1 $): $ \\int_{0}^{1} ${val}w e^{w}\\,dw $.`,
                `Apply Integration by Parts:${ibpTable(`${val}w`, `${val}\\,dw`, `e^{w}\\,dw`, `e^{w}`)}`,
                `Substitute: $ \\left[${val}w e^{w} - ${val}e^{w}\\right]_{0}^{1} = \\left[${val}(w - 1)e^{w}\\right]_{0}^{1} $.`,
                `Substitute limits: $ ${val}(1 - 1)e^{1} - ${val}(0 - 1)e^{0} = 0 - (-${val}) $`,
                `Final Answer: $ ${val} $`
            ];
            return { expr: `def_both_esqrt`, tex, antiExpr: `${val}`, antiTex: `${val}`, steps, isDefinite: true };
        }
    },

    combined: {
        generate: (v, diff) => {
            // Combined Techniques: IBP + U-Substitution (nested or side-by-side sums like Q37, Q38, Q45)
            let patterns;
            let isChallenge = false;
            if (diff === 'easy') {
                patterns = ['sum_ibp_usub_exp', 'sum_ibp_ln_usub'];
            } else if (diff === 'medium') {
                patterns = ['sum_ibp_usub_ln', 'sum_ibp_usub_exp2', 'ln_linear'];
            } else if (diff === 'hard') {
                patterns = ['sum_ibp_usub_ln', 'sum_ibp_usub_exp2', 'x_trig_linear'];
            } else {
                patterns = ['x3_ex2', 'x3_trigx2', 'e_sqrtx', 'trig_sqrtx', 'x_ln_x2b', 'x5_ex2', 'x5_trigx2', 'x2_exp_linear'];
                isChallenge = true;
            }
            const pat = patterns[rnd(0, patterns.length - 1)];
            const challengeTag = isChallenge ? 'Challenge: beyond the usual exam' : '';

            if (pat === 'sum_ibp_usub_exp') {
                // e.g. int -3x e^x + e^(-3x) - 3 dx (Q45)
                const a = rnz(-4, 4), k = -rnd(2, 4), c = rnd(1, 6);
                const kF = frac(1, k);
                const expr = `(${a}*${v}*e^${v} + e^(${k}*${v}) - ${c})`;
                const tex = `${a === 1 ? '' : (a === -1 ? '-' : a)}${v}e^{${v}} + e^{${k}${v}} - ${c}`;
                const antiExpr = `(${a}*${v}*e^${v} - ${a}*e^${v} + ${fracToExpr(kF)}*e^(${k}*${v}) - ${c}*${v})`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(a), `${v}e^{${v}}`),
                    fmtTermTex(frac(-a), `e^{${v}}`),
                    fmtTermTex(kF, `e^{${k}${v}}`),
                    fmtTermTex(frac(-c), v)
                ]) + ' + C';
                const uTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const duTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const steps = [
                    `Split into separate terms: $ \\int ${uTex}e^{${v}}\\,d${v} + \\int e^{${k}${v}}\\,d${v} - \\int ${c}\\,d${v} $.`,
                    `First term (IBP):${ibpTable(uTex, duTex, `e^{${v}}\\,d${v}`, `e^{${v}}`)}Gives $ ${joinSignedTerms([fmtTermTex(frac(a), `${v}e^{${v}}`), fmtTermTex(frac(-a), `e^{${v}}`)])} $.`,
                    `Second term (U-Sub): let $ w = ${k}${v} $, $ dw = ${k}\\,d${v} $ ($ d${v} = \\frac{dw}{${k}} $). Substitute: $ \\int e^{w} \\cdot \\frac{dw}{${k}} = ${joinSignedTerms([fmtTermTex(kF, `e^{${k}${v}}`)])} $.`,
                    `Third term (Constant): $ -\\int ${c}\\,d${v} = -${c}${v} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'sum_ibp_ln_usub') {
                // e.g. int 2 ln(x) + 6 e^(3x) dx
                const a = rnz(-4, 4), k = rnd(2, 4), m = rnz(-3, 3);
                const b = m * k;
                const expr = `(${a}*log(${v}) + ${b}*e^(${k}*${v}))`;
                const tex = joinSignedTerms([
                    fmtTermTex(frac(a), `\\ln(${v})`),
                    fmtTermTex(frac(b), `e^{${k}${v}}`)
                ]);
                const antiExpr = `(${a}*${v}*log(${v}) - ${a}*${v} + ${m}*e^(${k}*${v}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(a), `${v}\\ln(${v})`),
                    fmtTermTex(frac(-a), v),
                    fmtTermTex(frac(m), `e^{${k}${v}}`)
                ]) + ' + C';
                const dvTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const firstTermTex = joinSignedTerms([fmtTermTex(frac(a), `\\ln(${v})`)]);
                const secondSign = b >= 0 ? '+' : '-';
                const secondAbsTex = joinSignedTerms([fmtTermTex(frac(Math.abs(b)), `e^{${k}${v}}`)]);
                const secondResTex = joinSignedTerms([fmtTermTex(frac(m), `e^{${k}${v}}`)]);
                const steps = [
                    `Split into two terms: $ \\int ${firstTermTex}\\,d${v} ${secondSign} \\int ${secondAbsTex}\\,d${v} $.`,
                    `First term (IBP):${ibpTable(`\\ln(${v})`, `\\frac{1}{${v}}\\,d${v}`, dvTex, vTex)}Gives $ ${joinSignedTerms([fmtTermTex(frac(a), `${v}\\ln(${v})`), fmtTermTex(frac(-a), v)])} $.`,
                    `Second term (U-Sub): let $ w = ${k}${v} $, $ dw = ${k}\\,d${v} $ ($ d${v} = \\frac{dw}{${k}} $). Substitute: $ \\int ${b}e^{w} \\cdot \\frac{dw}{${k}} = ${secondResTex} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'sum_ibp_usub_ln') {
                // e.g. int 2x ln(x) - 3/(x ln(x)) dx (Q37)
                const a = rnd(2, 6), b = rnd(2, 5);
                const C1 = frac(a, 2), C2 = frac(-a, 4);
                const expr = `(${a}*${v}*log(${v}) - ${b}/(${v}*log(${v})))`;
                const tex = `${a}${v}\\ln(${v}) - \\frac{${b}}{${v}\\ln(${v})}`;
                const antiExpr = `(${fracToExpr(C1)}*${v}^2*log(${v}) + ${fracToExpr(C2)}*${v}^2 - ${b}*log(abs(log(${v}))))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{2}\\ln(${v})`),
                    fmtTermTex(C2, `${v}^{2}`),
                    fmtTermTex(frac(-b), `\\ln|\\ln(${v})|`)
                ]) + ' + C';
                const vTex = joinSignedTerms([fmtTermTex(C1, `${v}^{2}`)]);
                const steps = [
                    `Split into two terms: $ \\int ${a}${v}\\ln(${v})\\,d${v} - \\int \\frac{${b}}{${v}\\ln(${v})}\\,d${v} $.`,
                    `First term (IBP):${ibpTable(`\\ln(${v})`, `\\frac{1}{${v}}\\,d${v}`, `${a}${v}\\,d${v}`, vTex)}Gives $ ${joinSignedTerms([fmtTermTex(C1, `${v}^{2}\\ln(${v})`), fmtTermTex(C2, `${v}^{2}`)])} $.`,
                    `Second term (U-Sub): let $ w = \\ln(${v}) $, $ dw = \\frac{1}{${v}}\\,d${v} $ ($ d${v} = ${v}\\,dw $). Substitute: $ -\\int \\frac{${b}}{${v}w} \\cdot (${v}\\,dw) = -${b}\\ln|\\ln(${v})| $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'sum_ibp_usub_exp2') {
                // e.g. int 2x/e^x - x/e^(x^2) + 7e^x dx (Q38)
                const a = rnd(2, 5), c = rnd(2, 7);
                const half = frac(1, 2);
                const expr = `(${a}*${v}/e^${v} - ${v}/e^(${v}^2) + ${c}*e^${v})`;
                const tex = `\\frac{${a}${v}}{e^{${v}}} - \\frac{${v}}{e^{${v}^{2}}} + ${c}e^{${v}}`;
                const antiExpr = `(-${a}*${v}*e^(-${v}) - ${a}*e^(-${v}) + 0.5*e^(-${v}^2) + ${c}*e^${v})`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(-a), `${v}e^{-${v}}`),
                    fmtTermTex(frac(-a), `e^{-${v}}`),
                    fmtTermTex(half, `e^{-${v}^{2}}`),
                    fmtTermTex(frac(c), `e^{${v}}`)
                ]) + ' + C';
                const steps = [
                    `Rewrite with negative exponents: $ \\int ${a}${v}e^{-${v}}\\,d${v} - \\int ${v}e^{-${v}^{2}}\\,d${v} + \\int ${c}e^{${v}}\\,d${v} $.`,
                    `First term (IBP):${ibpTable(`${a}${v}`, `${a}\\,d${v}`, `e^{-${v}}\\,d${v}`, `-e^{-${v}}`)}Gives $ -${a}${v}e^{-${v}} - ${a}e^{-${v}} $.`,
                    `Second term (U-Sub): let $ w = -${v}^{2} $, $ dw = -2${v}\\,d${v} $ ($ d${v} = \\frac{dw}{-2${v}} $). Substitute: $ -\\int ${v}e^{w} \\cdot \\frac{dw}{-2${v}} = +\\frac{1}{2}e^{-${v}^{2}} $.`,
                    `Third term (Basic): $ \\int ${c}e^{${v}}\\,d${v} = ${c}e^{${v}} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'x3_ex2') {
                const m = rnz(-4, 4);
                const expr = `(${2 * m}*${v}^3*e^(${v}^2))`;
                const tex = joinSignedTerms([fmtTermTex(frac(2 * m), `${v}^{3} e^{${v}^{2}}`)]);
                const antiExpr = `(${m}*${v}^2*e^(${v}^2) - ${m}*e^(${v}^2))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(m), `${v}^{2} e^{${v}^{2}}`),
                    fmtTermTex(frac(-m), `e^{${v}^{2}}`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}^{3} e^{w} \\cdot \\frac{dw}{2${v}} = \\int ${m}${v}^{2} e^{w}\\,dw = \\int ${m}w e^{w}\\,dw $ (since $ ${v}^{2} = w $).`,
                    `Apply Integration by Parts ($ u = ${m === 1 ? 'w' : `${m}w`} $, $ dv = e^{w}\\,dw $): $ ${m}(w - 1)e^{w} + C $.`,
                    `Substitute back $ w = ${v}^{2} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            if (pat === 'x3_trigx2') {
                const m = rnz(-4, 4);
                const isSin = rnd(0, 1) === 1;
                const expr = `(${2 * m}*${v}^3*${isSin ? 'sin' : 'cos'}(${v}^2))`;
                const tex = joinSignedTerms([fmtTermTex(frac(2 * m), `${v}^{3}\\${isSin ? 'sin' : 'cos'}(${v}^{2})`)]);
                // int m w sin(w) = -m w cos(w) + m sin(w)
                // int m w cos(w) =  m w sin(w) + m cos(w)
                const C1 = frac(isSin ? -m : m);
                const C2 = frac(m);
                const f1 = isSin ? 'cos' : 'sin';
                const f2 = isSin ? 'sin' : 'cos';
                const antiExpr = `(${fracToExpr(C1)}*${v}^2*${f1}(${v}^2) + ${fracToExpr(C2)}*${f2}(${v}^2))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{2}\\${f1}(${v}^{2})`),
                    fmtTermTex(C2, `\\${f2}(${v}^{2})`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}^{3}\\${isSin ? 'sin' : 'cos'}(w) \\cdot \\frac{dw}{2${v}} = \\int ${m}w\\${isSin ? 'sin' : 'cos'}(w)\\,dw $ (since $ ${v}^{2} = w $).`,
                    `Apply Integration by Parts ($ u = ${m === 1 ? 'w' : `${m}w`} $, $ dv = \\${isSin ? 'sin' : 'cos'}(w)\\,dw $).`,
                    `Substitute back $ w = ${v}^{2} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            if (pat === 'ln_linear') {
                const k = rnd(2, 4), b = rnd(1, 7), m = rnz(-3, 3);
                const a = m * k;
                const wTex = joinSignedTerms([fmtTermTex(frac(k), v), fmtTermTex(frac(b), '')]);
                const wExpr = `(${k}*${v} + ${b})`;
                const expr = `(${a}*log(${wExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `\\ln(${wTex})`)]);
                const antiExpr = `(${m}*${wExpr}*log(${wExpr}) - ${m}*${wExpr})`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(m), `(${wTex})\\ln(${wTex})`),
                    fmtTermTex(frac(-m), `(${wTex})`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = ${wTex} $, so $ dw = ${k}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{${k}} $. Substitute: $ \\int ${a}\\ln(w) \\cdot \\frac{dw}{${k}} = \\int ${m}\\ln(w)\\,dw $.`,
                    `Apply Integration by Parts ($ u = \\ln(w) $, $ dv = ${m}\\,dw $): $ ${m}w\\ln(w) - ${m}w + C $.`,
                    `Substitute back $ w = ${wTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'e_sqrtx') {
                const a = rnz(-4, 4);
                const expr = `(${a}*e^sqrt(${v}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `e^{\\sqrt{${v}}}`)]);
                const antiExpr = `(${2 * a}*sqrt(${v})*e^sqrt(${v}) - ${2 * a}*e^sqrt(${v}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(2 * a), `\\sqrt{${v}}\\,e^{\\sqrt{${v}}}`),
                    fmtTermTex(frac(-2 * a), `e^{\\sqrt{${v}}}`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = \\sqrt{${v}} $, so $ ${v} = w^{2} $ and $ d${v} = 2w\\,dw $.`,
                    `Replace $ \\sqrt{${v}} $ and $ d${v} $: $ \\int ${a}e^{w} \\cdot (2w\\,dw) = \\int ${2 * a}w e^{w}\\,dw $.`,
                    `Apply Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(`${2 * a}w`, `${2 * a}\\,dw`, `e^{w}\\,dw`, `e^{w}`)}`,
                    `Evaluate: $ ${2 * a}we^{w} - \\int ${2 * a}e^{w}\\,dw = ${2 * a}we^{w} - ${2 * a}e^{w} + C $.`,
                    `Substitute back $ w = \\sqrt{${v}} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            if (pat === 'trig_sqrtx') {
                const a = rnz(-4, 4);
                const isSin = rnd(0, 1) === 1;
                const expr = `(${a}*${isSin ? 'sin' : 'cos'}(sqrt(${v})))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `\\${isSin ? 'sin' : 'cos'}(\\sqrt{${v}})`)]);
                const C1 = frac(isSin ? -2 * a : 2 * a);
                const C2 = frac(2 * a);
                const f1 = isSin ? 'cos' : 'sin';
                const f2 = isSin ? 'sin' : 'cos';
                const antiExpr = `(${fracToExpr(C1)}*sqrt(${v})*${f1}(sqrt(${v})) + ${fracToExpr(C2)}*${f2}(sqrt(${v})))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `\\sqrt{${v}}\\,\\${f1}(\\sqrt{${v}})`),
                    fmtTermTex(C2, `\\${f2}(\\sqrt{${v}})`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = \\sqrt{${v}} $, so $ ${v} = w^{2} $ and $ d${v} = 2w\\,dw $.`,
                    `Replace $ \\sqrt{${v}} $ and $ d${v} $: $ \\int ${a}\\${isSin ? 'sin' : 'cos'}(w) \\cdot (2w\\,dw) = \\int ${2 * a}w\\${isSin ? 'sin' : 'cos'}(w)\\,dw $.`,
                    `Apply Integration by Parts ($ \\int u\\,dv = uv - \\int v\\,du $):${ibpTable(`${2 * a}w`, `${2 * a}\\,dw`, `\\${isSin ? 'sin' : 'cos'}(w)\\,dw`, `${isSin ? '-' : ''}\\${f1}(w)`)}`,
                    `Evaluate $ uv - \\int v\\,du $ and integrate the remaining $ \\${f1}(w) $ term, then substitute back $ w = \\sqrt{${v}} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            if (pat === 'x5_ex2') {
                const m = rnz(-3, 3);
                const expr = `(${2 * m}*${v}^5*e^(${v}^2))`;
                const tex = joinSignedTerms([fmtTermTex(frac(2 * m), `${v}^{5} e^{${v}^{2}}`)]);
                const antiExpr = `(${m}*${v}^4*e^(${v}^2) - ${2 * m}*${v}^2*e^(${v}^2) + ${2 * m}*e^(${v}^2))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(m), `${v}^{4} e^{${v}^{2}}`),
                    fmtTermTex(frac(-2 * m), `${v}^{2} e^{${v}^{2}}`),
                    fmtTermTex(frac(2 * m), `e^{${v}^{2}}`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}^{5} e^{w} \\cdot \\frac{dw}{2${v}} = \\int ${m}${v}^{4} e^{w}\\,dw = \\int ${m}w^{2} e^{w}\\,dw $ (since $ ${v}^{4} = w^{2} $).`,
                    `Apply Integration by Parts (Round 1):${ibpTable(`${m}w^{2}`, `${2 * m}w\\,dw`, `e^{w}\\,dw`, `e^{w}`)}Gives $ ${m}w^{2}e^{w} - \\int ${2 * m}we^{w}\\,dw $.`,
                    `Apply Integration by Parts (Round 2):${ibpTable(`${2 * m}w`, `${2 * m}\\,dw`, `e^{w}\\,dw`, `e^{w}`)}Combining gives $ ${m}(w^{2} - 2w + 2)e^{w} + C $.`,
                    `Substitute back $ w = ${v}^{2} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            if (pat === 'x_ln_x2b') {
                const m = rnz(-3, 3), b = rnd(1, 6);
                const wTex = `${v}^{2} + ${b}`;
                const wExpr = `(${v}^2 + ${b})`;
                const expr = `(${2 * m}*${v}*log(${wExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(2 * m), `${v}\\ln(${wTex})`)]);
                const antiExpr = `(${m}*${wExpr}*log(${wExpr}) - ${m}*${wExpr})`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(frac(m), `(${wTex})\\ln(${wTex})`),
                    fmtTermTex(frac(-m), `(${wTex})`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = ${wTex} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}\\ln(w) \\cdot \\frac{dw}{2${v}} = \\int ${m}\\ln(w)\\,dw $.`,
                    `Apply Integration by Parts:${ibpTable(`\\ln(w)`, `\\frac{1}{w}\\,dw`, `${m}\\,dw`, `${m}w`)}Gives $ ${m}w\\ln(w) - \\int ${m}\\,dw = ${m}w\\ln(w) - ${m}w + C $.`,
                    `Substitute back $ w = ${wTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            if (pat === 'x_trig_linear') {
                const a = rnz(-3, 3), k = rnd(2, 4), b = rnz(-5, 5);
                const isSin = rnd(0, 1) === 1;
                const wTex = joinSignedTerms([fmtTermTex(frac(k), v), fmtTermTex(frac(b), '')]);
                const wExpr = `(${k}*${v} + ${b})`;
                const C1 = frac(isSin ? -a : a, k);
                const C2 = frac(a, k * k);
                const f1 = isSin ? 'cos' : 'sin';
                const f2 = isSin ? 'sin' : 'cos';
                const expr = `(${a}*${v}*${isSin ? 'sin' : 'cos'}(${wExpr}))`;
                const tex = joinSignedTerms([fmtTermTex(frac(a), `${v}\\${isSin ? 'sin' : 'cos'}(${wTex})`)]);
                const antiExpr = `(${fracToExpr(C1)}*${v}*${f1}(${wExpr}) + ${fracToExpr(C2)}*${f2}(${wExpr}))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}\\${f1}(${wTex})`),
                    fmtTermTex(C2, `\\${f2}(${wTex})`)
                ]) + ' + C';
                const uTex = joinSignedTerms([fmtTermTex(frac(a), v)]);
                const duTex = `${a === 1 ? '' : (a === -1 ? '-' : a)}\\,d${v}`;
                const vTex = joinSignedTerms([fmtTermTex(frac(isSin ? -1 : 1, k), `\\${f1}(${wTex})`)]);
                const steps = [
                    `Use Integration by Parts (with U-Substitution $ w = ${wTex} $, $ dw = ${k}\\,d${v} $ to integrate $ dv $):${ibpTable(uTex, duTex, `\\${isSin ? 'sin' : 'cos'}(${wTex})\\,d${v}`, vTex)}`,
                    `Substitute into $ uv - \\int v\\,du $: $ ${joinSignedTerms([fmtTermTex(C1, `${v}\\${f1}(${wTex})`)])} - \\int ${joinSignedTerms([fmtTermTex(C1, `\\${f1}(${wTex})`)])}\\,d${v} $.`,
                    `Use the same U-Substitution $ w = ${wTex} $ to integrate the remaining $ \\${f1}(${wTex}) $ term (dividing by $ ${k} $ again).`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'x5_trigx2') {
                const m = rnz(-3, 3);
                const isSin = rnd(0, 1) === 1;
                const C1 = frac(isSin ? -m : m);
                const C2 = frac(2 * m);
                const C3 = frac(isSin ? 2 * m : -2 * m);
                const f1 = isSin ? 'cos' : 'sin';
                const f2 = isSin ? 'sin' : 'cos';
                const expr = `(${2 * m}*${v}^5*${isSin ? 'sin' : 'cos'}(${v}^2))`;
                const tex = joinSignedTerms([fmtTermTex(frac(2 * m), `${v}^{5}\\${isSin ? 'sin' : 'cos'}(${v}^{2})`)]);
                const antiExpr = `(${fracToExpr(C1)}*${v}^4*${f1}(${v}^2) + ${fracToExpr(C2)}*${v}^2*${f2}(${v}^2) + ${fracToExpr(C3)}*${f1}(${v}^2))`;
                const antiTex = joinSignedTerms([
                    fmtTermTex(C1, `${v}^{4}\\${f1}(${v}^{2})`),
                    fmtTermTex(C2, `${v}^{2}\\${f2}(${v}^{2})`),
                    fmtTermTex(C3, `\\${f1}(${v}^{2})`)
                ]) + ' + C';
                const steps = [
                    `Start with U-Substitution: let $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}^{5}\\${isSin ? 'sin' : 'cos'}(w) \\cdot \\frac{dw}{2${v}} = \\int ${m}w^{2}\\${isSin ? 'sin' : 'cos'}(w)\\,dw $ (since $ ${v}^{4} = w^{2} $).`,
                    `Apply Integration by Parts (Round 1):${ibpTable(`${m}w^{2}`, `${2 * m}w\\,dw`, `\\${isSin ? 'sin' : 'cos'}(w)\\,dw`, `${isSin ? '-' : ''}\\${f1}(w)`)}`,
                    `Apply Integration by Parts a second time on the resulting $ w\\${f1}(w) $ integral, then substitute back $ w = ${v}^{2} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
            }

            // x2_exp_linear: a x^2 e^(kx + b) (2-step IBP + linear U-Sub)
            const a = rnz(-3, 3), k = rnd(2, 3), b = rnz(-4, 4);
            const wTex = joinSignedTerms([fmtTermTex(frac(k), v), fmtTermTex(frac(b), '')]);
            const wExpr = `(${k}*${v} + ${b})`;
            const C1 = frac(a, k);
            const C2 = frac(-2 * a, k * k);
            const C3 = frac(2 * a, k * k * k);
            const expr = `(${a}*${v}^2*e^(${wExpr}))`;
            const tex = joinSignedTerms([fmtTermTex(frac(a), `${v}^{2} e^{${wTex}}`)]);
            const antiExpr = `(${fracToExpr(C1)}*${v}^2*e^(${wExpr}) + ${fracToExpr(C2)}*${v}*e^(${wExpr}) + ${fracToExpr(C3)}*e^(${wExpr}))`;
            const antiTex = joinSignedTerms([
                fmtTermTex(C1, `${v}^{2} e^{${wTex}}`),
                fmtTermTex(C2, `${v} e^{${wTex}}`),
                fmtTermTex(C3, `e^{${wTex}}`)
            ]) + ' + C';
            const u1Tex = joinSignedTerms([fmtTermTex(frac(a), `${v}^{2}`)]);
            const du1Tex = `${joinSignedTerms([fmtTermTex(frac(2 * a), v)])}\\,d${v}`;
            const v1Tex = joinSignedTerms([fmtTermTex(frac(1, k), `e^{${wTex}}`)]);
            const r1Coeff = frac(2 * a, k);
            const u2Tex = joinSignedTerms([fmtTermTex(r1Coeff, v)]);
            const du2Tex = `${joinSignedTerms([fmtTermTex(r1Coeff, '')])}\\,d${v}`;
            const steps = [
                `Apply Integration by Parts twice, using U-Substitution $ w = ${wTex} $ ($ dw = ${k}\\,d${v} $) each time $ e^{${wTex}} $ is integrated.`,
                `Round 1 setup:${ibpTable(u1Tex, du1Tex, `e^{${wTex}}\\,d${v}`, v1Tex)}`,
                `After Round 1: $ ${joinSignedTerms([fmtTermTex(C1, `${v}^{2} e^{${wTex}}`)])} - \\int ${u2Tex} e^{${wTex}}\\,d${v} $.`,
                `Round 2 setup:${ibpTable(u2Tex, du2Tex, `e^{${wTex}}\\,d${v}`, v1Tex)}`,
                `Combine Round 2 into Round 1 and integrate the final $ e^{${wTex}} $ term.`,
                `Final Answer: $ ${antiTex} $`
            ];
            return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'], challengeTag, shape: pat };
        }
    }
};

function getCorrectTex(steps, fallback) {
    if (steps && steps.length > 0) {
        const lastStep = steps[steps.length - 1];
        const match = lastStep.match(/\$([^\$]+)\$/);
        if (match) return match[1].trim();
    }
    return fallback || '0';
}

const EQUIV_TEST_POINTS = [0.2, 0.45, 0.85, 1.35, 2.05, 2.75, 3.45];

function splitConstC(tex) {
    if (!tex) return { core: '', hasC: false };
    const m = tex.match(/\s*\+\s*C\s*$/);
    if (m) return { core: tex.slice(0, m.index).trim(), hasC: true };
    return { core: tex.trim(), hasC: false };
}

function latexToMathExpr(tex) {
    if (!tex || typeof math === 'undefined') return null;
    try {
        let s = splitConstC(tex).core;
        s = s.replace(/\\left/g, '').replace(/\\right/g, '');
        s = s.replace(/\\,/g, ' ').replace(/\\cdot/g, '*');
        s = s.replace(/\\pi\b/g, '(pi)');
        // Convert \ln|...| (handle one nested level like \ln|\ln(x)|)
        s = s.replace(/\\ln\s*\|([^|]+)\|/g, 'log(abs($1))');
        s = s.replace(/\\ln\s*\(/g, 'log(');
        // Convert \sqrt[n]{...} and \sqrt{...}
        s = s.replace(/\\sqrt\[([^\]]+)\]\{([^{}]+)\}/g, '(($2)^(1/($1)))');
        for (let pass = 0; pass < 4; pass++) {
            s = s.replace(/\\sqrt\{([^{}]+)\}/g, 'sqrt($1)');
        }
        // Convert \frac{a}{b} (iteratively for nested braces)
        for (let pass = 0; pass < 6; pass++) {
            const next = s.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '(($1)/($2))');
            if (next === s) break;
            s = next;
        }
        // Convert \sin^{n}(arg) / \cos^{n}(arg) / \ln^{n}(arg) -> (sin(arg))^(n)
        s = s.replace(/\\(sin|cos)\^\{([^{}]+)\}\(([^()]+)\)/g, '($1($3))^($2)');
        s = s.replace(/\\(sin|cos)\^([0-9]+)\(([^()]+)\)/g, '($1($3))^($2)');
        s = s.replace(/log\^\{([^{}]+)\}\(([^()]+)\)/g, '(log($2))^($1)');
        s = s.replace(/log\^([0-9]+)\(([^()]+)\)/g, '(log($2))^($1)');
        s = s.replace(/\\sin/g, 'sin').replace(/\\cos/g, 'cos');
        // Replace remaining curly braces used for grouping exponents
        s = s.replace(/\{/g, '(').replace(/\}/g, ')');
        if (s.includes('\\')) return null; // unparsed LaTeX command
        // Implicit multiplication
        s = s.replace(/(\d)\s*([a-z(])/g, '$1*$2');
        s = s.replace(/\)\s*(\()/g, ')*$1');
        s = s.replace(/\)\s*([a-z0-9])/g, ')*$1');
        s = s.replace(/\b([xte])\s*(?=(sin|cos|log|sqrt|abs|pi|[xte])\b)/g, '$1*');
        s = s.replace(/\b([xt])\s*\(/g, '$1*(');
        math.compile(s);
        return s;
    } catch (e) {
        return null;
    }
}

function isExprValid(expr, varName, isDefinite) {
    if (!expr || typeof math === 'undefined') return false;
    try {
        const code = math.compile(expr);
        if (isDefinite) {
            const v = code.evaluate({});
            return typeof v === 'number' && !isNaN(v) && isFinite(v);
        }
        let ok = 0;
        for (const pt of EQUIV_TEST_POINTS) {
            try {
                const v = code.evaluate({ [varName]: pt });
                if (typeof v === 'number' && !isNaN(v) && isFinite(v)) ok++;
            } catch (e) { }
        }
        return ok >= 3;
    } catch (e) {
        return false;
    }
}

function areExpressionsEquivalent(exprA, exprB, varName, isDefinite) {
    if (!exprA || !exprB || typeof math === 'undefined') return false;
    try {
        const codeA = math.compile(exprA);
        const codeB = math.compile(exprB);
        if (isDefinite) {
            const a = codeA.evaluate({});
            const b = codeB.evaluate({});
            if (typeof a !== 'number' || typeof b !== 'number' || !isFinite(a) || !isFinite(b)) return false;
            return abs(a - b) <= 1e-4 * Math.max(1, abs(a), abs(b));
        }
        const diffs = [];
        for (const pt of EQUIV_TEST_POINTS) {
            try {
                const a = codeA.evaluate({ [varName]: pt });
                const b = codeB.evaluate({ [varName]: pt });
                if (typeof a !== 'number' || typeof b !== 'number' || !isFinite(a) || !isFinite(b)) continue;
                diffs.push({ d: a - b, scale: Math.max(1, abs(a), abs(b)) });
            } catch (e) { }
        }
        if (diffs.length < 3) return true; // conservatively reject if not enough overlap points
        const base = diffs[0].d;
        for (let i = 1; i < diffs.length; i++) {
            const tol = 1e-3 * Math.max(1, abs(base), diffs[i].scale);
            if (abs(diffs[i].d - base) > tol) return false;
        }
        return true;
    } catch (e) {
        return true; // conservatively reject on evaluation error
    }
}

const cleanTex = s => !s ? s : String(s)
    .replace(/- -/g, '+ ').replace(/\+ -/g, '- ')
    .replace(/(^|[\s(\[{=])(-?)1(\\(?:ln|sin|cos|tan|frac|sqrt))/g, '$1$2$3')
    .replace(/(^|[^\d}])(\d+)\\frac\{1\}\{((?:[^{}]|\{[^{}]*\})+)\}/g, '$1\\frac{$2}{$3}')
    .replace(/(\\[a-z]+|\))\^\{1\}(?![\d}])/g, '$1');

function getFunctionFamily(tex) {
    if (!tex) return 'poly';
    const hasExp = /e\^|\d\^/.test(tex);
    const hasLog = /\\ln|\\log/.test(tex);
    const hasTrig = /\\sin|\\cos|\\tan|\\sec|\\csc|\\cot/.test(tex);
    return `${hasExp ? 'E' : ''}${hasLog ? 'L' : ''}${hasTrig ? 'T' : ''}` || 'poly';
}

function splitTopLevelTerms(core) {
    const terms = [];
    let depth = 0, cur = '';
    for (let i = 0; i < core.length; i++) {
        const ch = core[i];
        if (ch === '{' || ch === '(' || ch === '[') depth++;
        else if (ch === '}' || ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
        if (depth === 0 && i > 0 && (ch === '+' || ch === '-') && core[i - 1] === ' ' && core[i + 1] === ' ') {
            terms.push(cur.trim());
            cur = ch === '-' ? '-' : '';
            i++; // skip trailing space
        } else {
            cur += ch;
        }
    }
    if (cur.trim()) terms.push(cur.trim());
    return terms;
}

function generateDistractors(rule, varName, difficulty, correctTex, correctExpr, isDefinite, count = 4, integrandExpr = null, integrandTex = null) {
    correctTex = cleanTex(simplifyLatexFractions(correctTex));
    const accepted = [{ tex: correctTex, expr: correctExpr }];
    const { core, hasC } = splitConstC(correctTex);
    const targetFamily = getFunctionFamily(correctTex);

    function tryAdd(candTex, candExpr) {
        if (!candTex) return false;
        candTex = cleanTex(simplifyLatexFractions(candTex));
        if (candTex === correctTex) return false;
        if (accepted.some(a => a.tex === candTex)) return false;
        const resolvedExpr = candExpr || latexToMathExpr(candTex);
        if (!resolvedExpr) return false;
        if (!isExprValid(resolvedExpr, varName, isDefinite)) return false;
        for (const prev of accepted) {
            if (areExpressionsEquivalent(resolvedExpr, prev.expr, varName, isDefinite)) return false;
        }
        accepted.push({ tex: candTex, expr: resolvedExpr });
        return true;
    }

    const wrapC = c => hasC ? `${c} + C` : c;
    const terms = splitTopLevelTerms(core);

    // 1. Named student-mistake distractors
    // 1a. IBP / multi-term: flip sign of second term, or drop second term
    if (terms.length >= 2) {
        const flippedSecond = terms.map((t, idx) => {
            if (idx !== 1) return t;
            return t.startsWith('-') ? t.slice(1).trim() : '-' + t;
        });
        const rebuiltFlip = flippedSecond.map((t, idx) => idx === 0 ? t : (t.startsWith('-') ? ` - ${t.slice(1).trim()}` : ` + ${t}`)).join('');
        tryAdd(wrapC(rebuiltFlip), null);

        if (rule === 'parts' || rule === 'combined') {
            // Dropped second term (e.g. uv without - int v du)
            tryAdd(wrapC(terms[0]), null);
        }
    }

    // 1b. Sign error: negate entire expression (wrap multi-term cores so display matches stored -1*(...))
    const negatedCore = terms.length >= 2
        ? `-\\left(${core}\\right)`
        : (core.startsWith('-') ? core.slice(1).trim() : '-' + core);
    tryAdd(wrapC(negatedCore), `(-1*(${correctExpr}))`);

    // 1c. Forgot chain-rule factor (missing 1/k): detect inner linear coefficient k in (kx...) or ^{kx}
    const innerCoeffMatch = core.match(/(?:\(|e\^\{)(-?[2-9])(?:\\,)?[a-z]/);
    if (innerCoeffMatch) {
        const k = Math.abs(parseInt(innerCoeffMatch[1], 10));
        if (k >= 2) {
            // Drop leading denominator \frac{1}{k} or multiply whole core by k
            if (core.includes(`\\frac{1}{${k}}`)) {
                tryAdd(wrapC(core.replace(`\\frac{1}{${k}}`, '')), null);
            } else if (/^-?\\frac\{(\d+)\}\{(\d+)\}/.test(core)) {
                tryAdd(wrapC(core.replace(/^(-?)\\frac\{(\d+)\}\{(\d+)\}/, (m, sgn, p, q) => {
                    const num = parseInt(p, 10) * k, den = parseInt(q, 10);
                    const f = frac(sgn === '-' ? -num : num, den);
                    return fracToTex(f);
                })), null);
            } else {
                tryAdd(wrapC(`${k}\\left(${core}\\right)`), `(${k}*(${correctExpr}))`);
            }
        }
    }

    // 1d. Forgot to divide by n+1 (drop leading fraction denominator)
    if (/^-?\\frac\{(\d+)\}\{(\d+)\}/.test(core)) {
        const droppedDen = core.replace(/^(-?)\\frac\{(\d+)\}\{(\d+)\}/, (_, sgn, p) => (p === '1' ? sgn : `${sgn}${p}`));
        tryAdd(wrapC(droppedDen), null);
    }

    // 1e. Forgot to add 1 to exponent (n -> n-1) or added 2 (n -> n+1)
    if (/\^\{([2-9])\}/.test(core)) {
        tryAdd(wrapC(core.replace(/\^\{([2-9])\}/, (_, p) => {
            const np = parseInt(p, 10) - 1;
            return np === 1 ? '' : `^{${np}}`;
        })), null);
        tryAdd(wrapC(core.replace(/\^\{([2-9])\}/, (_, p) => `^{${parseInt(p, 10) + 1}}`)), null);
    }

    // 1f. Trig swap (sin <-> cos)
    if (core.includes('\\sin') && !core.includes('\\cos')) {
        tryAdd(wrapC(core.replace(/\\sin/g, '\\cos')), null);
    } else if (core.includes('\\cos') && !core.includes('\\sin')) {
        tryAdd(wrapC(core.replace(/\\cos/g, '\\sin')), null);
    }

    // 1g. For ln problems, classic mistake of answering 1/x (differentiating ln instead of integrating)
    if (!isDefinite && (integrandTex || '').includes('\\ln')) {
        tryAdd(wrapC(`\\frac{1}{${varName}}`), `(1/${varName})`);
    }

    // 1h. Differentiated the integrand instead of integrating (indefinite only)
    if (!isDefinite && integrandExpr && typeof math !== 'undefined') {
        try {
            const safeIn = integrandExpr.replace(/log\s*\(\s*abs\s*\(([^()]+)\)\s*\)/g, 'log($1)');
            const dNode = math.simplify(math.derivative(safeIn, varName));
            const dExpr = dNode.toString();
            const dTex = cleanTex(dNode.toTex({ parenthesis: 'auto' }));
            if (dTex && dTex.length < 90 && !dTex.includes('undefined')) {
                tryAdd(wrapC(dTex), dExpr);
            }
        } catch (e) { }
    }

    // 2. Last-resort sibling problems ONLY when they share the same function family
    let retries = 35;
    while (accepted.length - 1 < count && retries-- > 0) {
        try {
            const sib = generators[rule].generate(varName, difficulty);
            if (Boolean(sib.isDefinite) !== Boolean(isDefinite)) continue;
            const sibTex = cleanTex(getCorrectTex(sib.steps, sib.antiTex));
            if (getFunctionFamily(sibTex) !== targetFamily) continue;
            tryAdd(sibTex, sib.antiExpr);
        } catch (e) { }
    }

    // 3. Guaranteed distinct scaled/shifted fallbacks with exact math expressions
    const scales = [
        { tex: (c) => `2\\left(${c}\\right)`, expr: (e) => `(2*(${e}))` },
        { tex: (c) => `\\frac{1}{2}\\left(${c}\\right)`, expr: (e) => `(0.5*(${e}))` },
        { tex: (c) => `-2\\left(${c}\\right)`, expr: (e) => `(-2*(${e}))` },
        { tex: (c) => `3\\left(${c}\\right)`, expr: (e) => `(3*(${e}))` }
    ];
    for (const sc of scales) {
        if (accepted.length - 1 >= count) break;
        tryAdd(wrapC(sc.tex(core)), sc.expr(correctExpr));
    }
    let bump = 1;
    while (accepted.length - 1 < count && bump < 20) {
        if (isDefinite) {
            tryAdd(`${core} + ${bump}`, `(${correctExpr}) + ${bump}`);
        } else {
            tryAdd(`${core} + ${bump}${varName} + C`, `(${correctExpr}) + ${bump}*${varName}`);
        }
        bump++;
    }
    let safeIdx = 1;
    while (accepted.length - 1 < count) {
        const fbTex = isDefinite ? `${safeIdx * 7}` : `${safeIdx}${varName}^{2} + C`;
        const fbExpr = isDefinite ? `${safeIdx * 7}` : `(${safeIdx}*${varName}^2)`;
        if (!accepted.some(a => a.tex === fbTex)) {
            accepted.push({ tex: fbTex, expr: fbExpr });
        }
        safeIdx++;
    }

    return accepted.slice(1, count + 1);
}

function generateQuizOptions(rule, varName, difficulty, correctTex, correctExpr, isDefinite, integrandExpr = null, integrandTex = null) {
    correctTex = cleanTex(simplifyLatexFractions(correctTex));
    const isNoneCorrect = (rnd(0, 3) === 0);
    const distractors = generateDistractors(rule, varName, difficulty, correctTex, correctExpr, isDefinite, 4, integrandExpr, integrandTex);
    let options = [];
    let correctOptionId = 'E';

    if (isNoneCorrect) {
        options = [
            { id: 'A', text: distractors[0].tex, expr: distractors[0].expr, isNone: false },
            { id: 'B', text: distractors[1].tex, expr: distractors[1].expr, isNone: false },
            { id: 'C', text: distractors[2].tex, expr: distractors[2].expr, isNone: false },
            { id: 'D', text: distractors[3].tex, expr: distractors[3].expr, isNone: false },
            { id: 'E', text: 'None of the above', expr: null, isNone: true }
        ];
    } else {
        const letters = ['A', 'B', 'C', 'D'];
        const correctIdx = rnd(0, 3);
        correctOptionId = letters[correctIdx];
        let dIdx = 0;
        for (let i = 0; i < 4; i++) {
            if (i === correctIdx) {
                options.push({ id: letters[i], text: correctTex, expr: correctExpr, isNone: false });
            } else {
                const d = distractors[dIdx++];
                options.push({ id: letters[i], text: d.tex, expr: d.expr, isNone: false });
            }
        }
        options.push({ id: 'E', text: 'None of the above', expr: null, isNone: true });
    }
    return { options, correctOptionId, isNoneCorrect, correctTex, correctExpr };
}

function renderInlineMath(str) {
    if (!str) return '';
    return str.replace(/\$([^\$]+)\$/g, (_, m) => katex.renderToString(m.trim(), { throwOnError: false }));
}

function stripForLeakCheck(str) {
    if (!str) return '';
    return String(str)
        .replace(/<[^>]+>/g, '')
        .replace(/\\left|\\right|\\,|\\;|\\!/g, '')
        .replace(/\$/g, '')
        .replace(/\+\s*C\b/g, '')
        .replace(/\s+/g, '');
}

function buildTieredHints(rule, steps, isDefinite, correctTex = '') {
    const safeSteps = (steps || []).slice(0, Math.max(0, (steps || []).length - 1));
    const answerCore = stripForLeakCheck(splitConstC(correctTex || '').core);
    const leaksAnswer = (hintStr) => {
        if (!hintStr) return false;
        if (/final answer/i.test(hintStr)) return true;
        if (answerCore.length < 2) return false;
        return stripForLeakCheck(hintStr).includes(answerCore);
    };

    // Tier 1: Technique
    const techNames = {
        basic: 'Try **Basic Antiderivative Rules** — integrate term by term after any algebraic rewrite.',
        usub: 'Try **U-Substitution** — look for an inner function whose derivative also appears in the integrand.',
        parts: 'Try **Integration by Parts** ($ \\int u\\,dv = uv - \\int v\\,du $) using LIATE to pick $ u $ and $ dv $.',
        definite: 'This is a **Definite Integral** — first find the antiderivative $ F(x) $ (using basic rules, U-Sub, or IBP), then evaluate $ F(b) - F(a) $.',
        combined: 'Try **Combined Techniques** — this uses both **U-Substitution** and **Integration by Parts** (either split into separate terms or substitute first).'
    };
    const h1 = `<strong>Hint 1 (Technique):</strong> ${(techNames[rule] || techNames.basic).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}`;

    const fallbackH2 = {
        basic: '<strong>Hint 2 (Rule &amp; form):</strong> Integrate term by term: use the power rule ($ \\int u^{n}\\,du = \\frac{u^{n+1}}{n+1} $ for $ n \\neq -1 $), the natural-log rule for $ u^{-1} $, the exponential rule, and basic trig antiderivatives.',
        usub: '<strong>Hint 2 (Rule &amp; form):</strong> Pick the inner expression as $ u $, find $ du $, rewrite the entire integral in terms of $ u $ and $ du $, integrate, and substitute back.',
        parts: '<strong>Hint 2 (Rule &amp; form):</strong> Use $ \\int u\\,dv = uv - \\int v\\,du $. Pick $ u $ via LIATE (Logs, Inverse trig, Algebraic, Trig, Exponential) and let $ dv $ be the remaining factor.',
        definite: '<strong>Hint 2 (Rule &amp; form):</strong> First find an antiderivative $ F(x) $, then evaluate $ F(\\text{upper}) - F(\\text{lower}) $.',
        combined: '<strong>Hint 2 (Rule &amp; form):</strong> Split sums into separate integrals (or substitute the inner expression first), then apply U-Substitution and Integration by Parts to the matching pieces.'
    };

    // Tier 2: Choice of u (or u and dv)
    let h2 = '';
    if (rule === 'usub') {
        const s0 = safeSteps[0] || '';
        const uMatch = s0.match(/Let \$ (u = [^$]+) \$/);
        h2 = uMatch
            ? `<strong>Hint 2 (Choose u):</strong> Try setting $ ${uMatch[1]} $, then compute $ du $.`
            : `<strong>Hint 2 (Choose u):</strong> ${s0}`;
    } else if (rule === 'parts') {
        const tableStep = safeSteps.find(s => s.includes('ibp-table')) || '';
        const uM = tableStep.match(/u =<\/span> \$ ([^$]+) \$/);
        const dvM = tableStep.match(/dv =<\/span> \$ ([^$]+) \$/);
        h2 = (uM && dvM)
            ? `<strong>Hint 2 (Choose u and dv):</strong> Let $ u = ${uM[1]} $ and $ dv = ${dvM[1]} $. Differentiate $ u $ and integrate $ dv $.`
            : fallbackH2.parts;
    } else if (rule === 'combined') {
        const s0 = safeSteps[0] || '';
        h2 = `<strong>Hint 2 (First step):</strong> ${s0}`;
    } else if (rule === 'definite') {
        const s0 = safeSteps[0] || '';
        const uMatch = s0.match(/\$ ([uw] = [^$]+) \$/);
        if (uMatch) {
            h2 = `<strong>Hint 2 (Choose substitution):</strong> Try $ ${uMatch[1]} $, find the differential, and update the limits of integration.`;
        } else if (s0.includes('ibp-table')) {
            const uM = s0.match(/u =<\/span> \$ ([^$]+) \$/);
            const dvM = s0.match(/dv =<\/span> \$ ([^$]+) \$/);
            h2 = (uM && dvM)
                ? `<strong>Hint 2 (Choose u and dv):</strong> Let $ u = ${uM[1]} $ and $ dv = ${dvM[1]} $.`
                : `<strong>Hint 2 (Antiderivative):</strong> Apply Integration by Parts to find $ F(x) $.`;
        } else {
            h2 = `<strong>Hint 2 (Antiderivative):</strong> ${s0}`;
        }
    } else {
        const sFirst = safeSteps.find(s => s.includes('$')) || safeSteps[0] || '';
        h2 = sFirst ? `<strong>Hint 2 (First term):</strong> ${sFirst}` : fallbackH2.basic;
    }
    if (!h2 || leaksAnswer(h2)) {
        h2 = fallbackH2[rule] || fallbackH2.basic;
    }

    // Tier 3: Setup (before final evaluation)
    let h3 = '';
    if (rule === 'usub') {
        const setup = safeSteps[1] || '';
        h3 = setup ? `<strong>Hint 3 (Setup):</strong> ${setup}` : '';
    } else if (rule === 'parts') {
        const setup = safeSteps[2] || safeSteps[1] || '';
        h3 = setup ? `<strong>Hint 3 (Setup):</strong> ${setup}` : '';
    } else if (rule === 'definite') {
        const setup = safeSteps[1] || '';
        h3 = setup ? `<strong>Hint 3 (Setup):</strong> ${setup}` : '';
    } else if (rule === 'combined') {
        const setup = safeSteps[1] || '';
        h3 = setup ? `<strong>Hint 3 (Setup):</strong> ${setup}` : '';
    } else {
        const setup = safeSteps.length >= 2 ? safeSteps[Math.min(2, safeSteps.length - 1)] : '';
        h3 = setup ? `<strong>Hint 3 (Next step):</strong> ${setup}` : '';
    }

    const h2Body = stripForLeakCheck(h2.replace(/^<strong>[^<]*<\/strong>/, ''));
    const h3Body = stripForLeakCheck(h3.replace(/^<strong>[^<]*<\/strong>/, ''));
    const hints = [h1, h2];
    if (h3 && h3Body && h3Body !== h2Body && !leaksAnswer(h3)) {
        hints.push(h3);
    }
    return hints;
}

function diagnoseNumericError(userNorm, prob) {
    if (!prob || prob.isDefinite || typeof math === 'undefined') return '';
    try {
        const uCode = math.compile(userNorm);
        const cCode = math.compile(prob.correctExpr);
        const pts = [0.6, 1.3, 2.1, 2.9, 3.7];

        // 1. Check exact sign flip: uVal + cVal is constant across all test points
        const sums = [];
        let maxScale = 1;
        for (const pt of pts) {
            try {
                const uV = uCode.evaluate({ [prob.varName]: pt });
                const cV = cCode.evaluate({ [prob.varName]: pt });
                if (typeof uV === 'number' && isFinite(uV) && typeof cV === 'number' && isFinite(cV)) {
                    maxScale = Math.max(maxScale, abs(cV));
                    sums.push(uV + cV);
                }
            } catch (e) {}
        }
        if (sums.length >= 4) {
            const base = sums[0];
            if (sums.every(v => abs(v - base) <= 1e-4 * maxScale)) {
                return '<div class="wrong-diagnosis"><strong>Sign error:</strong> your answer is the negative of the antiderivative &mdash; check your signs.</div>';
            }
        }

        // 2. Check constant-factor error: d/dx(yours) / integrand is a constant k != 1 across all test points
        const fCode = math.compile(prob.expr);
        const h = 1e-5;
        const ratios = [];
        for (const pt of pts) {
            try {
                const fV = fCode.evaluate({ [prob.varName]: pt });
                const uP = uCode.evaluate({ [prob.varName]: pt + h });
                const uM = uCode.evaluate({ [prob.varName]: pt - h });
                if (typeof fV === 'number' && isFinite(fV) && abs(fV) > 1e-4 && typeof uP === 'number' && typeof uM === 'number' && isFinite(uP) && isFinite(uM)) {
                    const dU = (uP - uM) / (2 * h);
                    if (isFinite(dU)) ratios.push(dU / fV);
                }
            } catch (e) {}
        }
        if (ratios.length >= 4) {
            const r0 = ratios[0];
            if (isFinite(r0) && abs(r0) > 1e-3 && abs(r0 - 1) > 1e-2 && abs(r0 + 1) > 1e-2 && ratios.every(r => abs(r - r0) <= 1e-2 * Math.max(1, abs(r0)))) {
                const nice = Math.abs(r0 - Math.round(r0)) < 0.02
                    ? `${Math.round(r0)}`
                    : (Math.abs(1 / r0 - Math.round(1 / r0)) < 0.02 ? `1/${Math.round(1 / r0)}` : r0.toFixed(2));
                return `<div class="wrong-diagnosis"><strong>Constant-factor error:</strong> your derivative is off by a constant factor of <code>${nice}</code> &mdash; check your chain-rule or power-rule divisor.</div>`;
            }
        }
    } catch (e) {}
    return '';
}

function buildWrongAnswerDetail(rawInput, prob) {
    if (!prob) return '';
    if (prob.isDefinite) {
        const fba = typeof katex !== 'undefined' ? katex.renderToString('F(b) - F(a)', { throwOnError: false }) : 'F(b) - F(a)';
        let diag = '';
        try {
            const uNorm = normalizeIntegralInput(rawInput, { isDefinite: true });
            const uVal = math.compile(uNorm).evaluate({});
            const cVal = math.compile(prob.correctExpr).evaluate({});
            if (typeof uVal === 'number' && typeof cVal === 'number' && isFinite(uVal) && isFinite(cVal) && abs(cVal) > 1e-5 && abs(uVal + cVal) <= 1e-4 * Math.max(1, abs(cVal))) {
                diag = `<div class="wrong-diagnosis"><strong>Sign error:</strong> your value has the opposite sign (check that you computed ${fba}, not F(a) &minus; F(b)).</div>`;
            }
        } catch (e) {}
        return `${diag}<div class="wrong-detail">Tip: Check your signs and verify you evaluated upper limit minus lower limit (${fba}).</div>`;
    }
    if (typeof math === 'undefined' || typeof katex === 'undefined' || !prob.integrandTex) return '';
    try {
        let userNorm = normalizeIntegralInput(rawInput, { isDefinite: false });
        if (!userNorm) return '';
        const diag = diagnoseNumericError(userNorm, prob);
        // Simplify log(abs(u)) -> log(u) only for readable symbolic differentiation
        userNorm = userNorm.replace(/log\s*\(\s*abs\s*\(([^()]+)\)\s*\)/g, 'log($1)');
        const derivNode = math.simplify(math.derivative(userNorm, prob.varName));
        const derivTex = derivNode.toTex({ parenthesis: 'auto' });
        const dHtml = katex.renderToString(`\\frac{d}{d${prob.varName}}\\text{(yours)} = ${derivTex}`, { throwOnError: false });
        const tHtml = katex.renderToString(`\\text{Target integrand} = ${prob.integrandTex}`, { throwOnError: false });
        return `${diag}<div class="wrong-detail deriv-compare"><div>${dHtml}</div><div>${tHtml}</div></div>`;
    } catch (e) {
        return '';
    }
}

function buildTechniqueWrongDetail(prob) {
    if (!prob) return '';
    const s0 = (prob.steps && prob.steps[0]) || '';
    const allSteps = (prob.steps || []).join(' ');
    let msg = '';
    if (prob.rule === 'usub') {
        const uM = s0.match(/Let \$ (u = [^$]+) \$, so \$ (du = [^$]+) \$/);
        if (uM) {
            msg = `Look at this integral: the inside, $ ${uM[1].replace(/^u\s*=\s*/, '')} $, has a derivative ($ ${uM[2]} $) that matches a factor outside (up to a constant) — so <strong>U-Substitution</strong> works.`;
        } else {
            msg = `Look for a composite inner expression in this integral whose derivative appears as a factor (up to a constant) — so <strong>U-Substitution</strong> works.`;
        }
    } else if (prob.rule === 'parts') {
        const uM = allSteps.match(/u =<\/span> \$ ([^$]+) \$/);
        const dvM = allSteps.match(/dv =<\/span> \$ ([^$]+) \$/);
        const isLoneLogOrInv = uM && dvM && /\\(?:ln|arcsin|arctan)/.test(uM[1]) && !new RegExp(`(^|[^a-z\\\\])${prob.varName}(?![a-z])`).test(dvM[1].replace(/\\,d[a-z]\b/, ''));
        if (isLoneLogOrInv) {
            msg = `A logarithm (or inverse trig function) has no elementary antiderivative, so use <strong>Integration by Parts</strong> with $ u = ${uM[1]} $ and $ dv = ${dvM[1]} $.`;
        } else if (uM && dvM) {
            msg = `This integral is a product of two distinct families where setting $ u = ${uM[1]} $ and $ dv = ${dvM[1]} $ simplifies it under $ \\int u\\,dv = uv - \\int v\\,du $ — so <strong>Integration by Parts</strong> fits.`;
        } else {
            msg = `This integral is a product of two distinct function families (or a lone logarithm) that U-Substitution does not cancel — so <strong>Integration by Parts</strong> fits.`;
        }
    } else if (prob.rule === 'combined') {
        if (/split into/i.test(s0)) {
            msg = `This integral splits into separate terms where one term needs <strong>Integration by Parts</strong> and another needs <strong>U-Substitution</strong> — so <strong>Combination of Techniques</strong> fits.`;
        } else {
            const wM = s0.match(/\$ (w = [^$]+) \$/);
            msg = wM
                ? `Start with <strong>U-Substitution</strong> ($ ${wM[1]} $) to simplify the inner function, and the resulting integral still needs <strong>Integration by Parts</strong> — so <strong>Combination of Techniques</strong> fits.`
                : `This integral requires a <strong>Combination of Techniques</strong> (U-Substitution and Integration by Parts together).`;
        }
    } else {
        msg = `Each term in this integral can be integrated directly term-by-term with elementary antiderivative rules (power, $ 1/${prob.varName} $, $ e^{${prob.varName}} $, or $ \\sin/\\cos $) — so <strong>Basic Integration Rules</strong> is the most efficient choice.`;
    }
    return `<div class="wrong-detail">${renderInlineMath(msg)}</div>`;
}

function generateProblem(retries = 12) {
    if (retries <= 0) return null;
    let activeRules = Object.keys(state.rules).filter(r => state.rules[r]);
    if (state.mode === 'ruleIdentification') {
        activeRules = activeRules.filter(r => r !== 'definite');
    }
    if (activeRules.length === 0) {
        activeRules = ['basic', 'usub'];
    }

    const rule = activeRules[rnd(0, activeRules.length - 1)];
    const v = getVar();

    let gen;
    try {
        gen = generators[rule].generate(v, state.difficulty);
    } catch (e) {
        console.error('Generator error', e);
        return generateProblem(retries - 1);
    }

    gen.tex = cleanTex(gen.tex);
    gen.antiTex = cleanTex(gen.antiTex);
    gen.steps = (gen.steps || []).map(st => cleanTex(st));

    const shapeKey = gen.shape ? `${rule}:${gen.shape}` : '';
    if (retries > 3 && (state.recentTex.includes(gen.tex) || (shapeKey && state.recentShapes.includes(shapeKey)))) {
        return generateProblem(retries - 1);
    }
    state.recentTex.push(gen.tex);
    if (state.recentTex.length > 10) state.recentTex.shift();
    if (shapeKey) {
        state.recentShapes.push(shapeKey);
        if (state.recentShapes.length > 4) state.recentShapes.shift();
    }

    const promptText = state.mode === 'ruleIdentification'
        ? 'Which integration technique is most appropriate or efficient for this integral?'
        : '';
    const cleanIntegrandTex = cleanTex(simplifyLatexFractions(gen.tex));
    const displayTex = gen.isDefinite
        ? cleanIntegrandTex
        : `\\int \\left(${cleanIntegrandTex}\\right)\\,d${v}`;

    const correctTex = cleanTex(simplifyLatexFractions(getCorrectTex(gen.steps, gen.antiTex)));
    const cleanSteps = gen.steps.map(st => cleanTex(simplifyLatexFractions(st)));
    const prob = {
        expr: gen.expr,
        integrandTex: cleanIntegrandTex,
        prompt: promptText,
        tex: displayTex,
        steps: cleanSteps,
        hints: buildTieredHints(rule, cleanSteps, !!gen.isDefinite, correctTex),
        correctExpr: gen.antiExpr,
        correctTex,
        varName: v,
        rule,
        rules: gen.rules || [rule],
        isDefinite: !!gen.isDefinite,
        challengeTag: gen.challengeTag || ''
    };
    prob.quizData = generateQuizOptions(rule, v, state.difficulty, correctTex, gen.antiExpr, !!gen.isDefinite, gen.expr, cleanIntegrandTex);
    return prob;
}

// Answer Normalization & Equivalence Checking
function expandFnPowers(str) {
    // Convert sin^3(x) -> (sin(x))^3, ln^2(x) -> (log(x))^2, etc., supporting nested parens
    const re = /\b(arcsin|arctan|arccos|sin|cos|tan|sec|csc|cot|log|ln)\s*\^\s*(-?\d+|\([^()]+\))\s*\(/g;
    let out = str;
    let safety = 10;
    while (safety-- > 0) {
        re.lastIndex = 0;
        const m = re.exec(out);
        if (!m) break;
        const fn = m[1] === 'ln' ? 'log' : m[1];
        const exp = m[2];
        const openIdx = m.index + m[0].length - 1;
        let depth = 0, closeIdx = -1;
        for (let i = openIdx; i < out.length; i++) {
            if (out[i] === '(') depth++;
            else if (out[i] === ')') {
                depth--;
                if (depth === 0) { closeIdx = i; break; }
            }
        }
        if (closeIdx === -1) break;
        const arg = out.slice(openIdx + 1, closeIdx);
        out = out.slice(0, m.index) + `(${fn}(${arg}))^${exp}` + out.slice(closeIdx + 1);
    }
    return out;
}

function normalizeIntegralInput(s, opts = {}) {
    if (!s) return '';
    let str = s.trim();
    // Only strip leading/trailing standalone arbitrary constant (+ C, - C, C + ..., + C1) for indefinite integrals
    if (!opts.isDefinite) {
        str = str.replace(/\s*[+-]\s*c(?:_?\d+)?\s*$/i, '');
        str = str.replace(/^[+-]?\s*c(?:_?\d+)?\s*\+\s*/i, '');
    }
    // Map Unicode superscripts (², ³, ⁴, ⁻², etc.) to ^n
    const supMap = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
    str = str.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, m => {
        const mapped = m.split('').map(ch => supMap[ch] || '').join('');
        return mapped.startsWith('-') ? `^(${mapped})` : `^${mapped}`;
    });
    str = str.toLowerCase();
    // Normalize common unicode math symbols; √x / √2 -> sqrt(x) / sqrt(2), √(...) -> sqrt(...)
    str = str.replace(/[\u2212\u2013\u2014]/g, '-').replace(/[\u00d7\u00b7]/g, '*').replace(/\u03c0/g, 'pi');
    str = str.replace(/\u221a\s*\(/g, 'sqrt(');
    str = str.replace(/\u221a\s*([a-z]|\d+(?:\.\d+)?)/g, 'sqrt($1)');
    // Normalize bare exponents on e BEFORE splitting digits from letters so 2e^-2x -> 2*e^(-2*x), e^2*x stays (e^2)*x, and e^sqrt(x) is untouched
    str = str.replace(/(?<![a-z])e\^\s*(-?(?:\d*[a-z]+|\d+)(?:\^\d+)?)(?![a-z]|\s*\()/g, 'e^($1)');
    // Split digits before letters FIRST (not before '(' or '|') so \b matches 3sin2t, 5ln|t|, 5ln(abs(t)), 2tan(x), 2sin^3(x), 3pi, 3e^x
    str = str.replace(/(\d)([a-z])/g, '$1*$2');
    // Function name directly followed by digits (+ optional *var): 3*sin2*t -> 3*sin(2*t), cos3*t -> cos(3*t), ln2 -> ln(2), log2 -> log(2)
    str = str.replace(/\b(sin|cos|tan|sec|csc|cot|ln|log)(\d+(?:\*[a-z])?)(?![a-z0-9(])/g, '$1($2)');
    // Split variable (x, t, u) immediately before a function name (e.g. xln(x), tln|t|, xsin(x), tcos(t)) without breaking tan(x)
    str = str.replace(/\b([xtu])(?=(?:arcsin|arctan|arccos|asin|atan|acos|sqrt|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|ln|log|abs|exp)\b)/g, '$1*');
    // Convert ln^n|...| -> (log(abs(...)))^n, ln|...| -> log(abs(...)), and general |...| -> abs(...)
    str = str.replace(/\bln\s*\^\s*(-?\d+|\([^()]+\))\s*\|([^|]+)\|/g, '(log(abs($2)))^$1');
    str = str.replace(/\bln\s*\|([^|]+)\|/g, 'log(abs($1))');
    str = str.replace(/\|([^|]+)\|/g, 'abs($1)');
    // Convert textbook function powers like sin^3(x) -> (sin(x))^3, ln^2(x) -> (log(x))^2
    str = expandFnPowers(str);
    // Convert ln -> log
    str = str.replace(/\bln\b/g, 'log');
    // Convert space-separated single-token args like "ln x" -> "log(x)", "sqrt x" -> "sqrt(x)", "sin 2x" -> "sin(2*x)"
    str = str.replace(/\b(log|sqrt|sin|cos|tan|sec|csc|cot)\s+([a-z0-9]+(?:\*[a-z0-9]+)*)(?!\s*\()/g, '$1($2)');

    // Protect known function names and pi from implicit-multiplication rules
    const tokens = [];
    const protectRe = /\b(arcsin|arctan|arccos|asin|atan|acos|sqrt|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|log|abs|exp)\b/g;
    str = str.replace(protectRe, (m) => {
        const id = tokens.length;
        tokens.push(m);
        return `\uE000${id}\uE001`;
    });
    str = str.replace(/\bpi(?=\b|[xtu(\uE000])/g, '\uE002');

    // Implicit multiplication
    str = str.replace(/(\d)([a-z(\uE000\uE002])/g, '$1*$2');
    str = str.replace(/(\d)\s+(?=[a-z(\uE000\uE002])/g, '$1*');
    str = str.replace(/\)([\w(\uE000\uE002])/g, ')*$1');
    str = str.replace(/\)\s+(?=[a-z(\uE000\uE002])/g, ')*');
    str = str.replace(/\uE002\s*(?=[a-z(\uE000])/g, '\uE002*');
    str = str.replace(/\be(?=[xtu(\uE000\uE002])/g, 'e*');
    str = str.replace(/\b([xtu])(?=[a-z(\uE000\uE002])/g, '$1*');
    str = str.replace(/\b([xtue])\s+(?=\uE000|\uE002|[xtue]\b|\()/g, '$1*');

    // Restore protected tokens
    str = str.replace(/\uE002/g, 'pi');
    str = str.replace(/\uE000(\d+)\uE001/g, (_, id) => tokens[parseInt(id, 10)]);
    return str;
}

function collectFreeSymbols(node) {
    const syms = new Set();
    const CONSTANTS = new Set(['e', 'pi', 'i', 'Infinity', 'NaN']);
    node.traverse((n, path, parent) => {
        if (n.isSymbolNode) {
            if (parent && parent.isFunctionNode && path === 'fn') return;
            if (!CONSTANTS.has(n.name)) syms.add(n.name);
        }
    });
    return [...syms];
}

function checkIntegralAnswer(userRaw, prob) {
    const rawTrim = (userRaw || '').trim();
    if (!rawTrim) return { isCorrect: false, error: 'parse_error' };

    const isDefinite = !!(prob && prob.isDefinite);
    const userNorm = normalizeIntegralInput(rawTrim, { isDefinite });
    if (!userNorm) return { isCorrect: false, error: 'parse_error' };

    let parsedNode, userCode, correctCode;
    try {
        parsedNode = math.parse(userNorm);
        userCode = parsedNode.compile();
        correctCode = math.compile(prob.correctExpr);
    } catch (e) {
        return { isCorrect: false, error: 'parse_error' };
    }

    const freeSyms = collectFreeSymbols(parsedNode);
    const hasConstC = freeSyms.some(sym => /^c(?:_?\d+)?$/i.test(sym));

    if (isDefinite) {
        if (hasConstC) {
            return {
                isCorrect: false,
                error: 'definite_has_c',
                message: 'Definite integrals evaluate to a numerical value and do not include an arbitrary constant (+ C).'
            };
        }
        if (freeSyms.length > 0) {
            return {
                isCorrect: false,
                error: 'wrong_variable',
                message: `Definite integrals evaluate to a number — remove the variable "${freeSyms[0]}" by substituting the bounds.`
            };
        }
        try {
            const uVal = userCode.evaluate({});
            const cVal = correctCode.evaluate({});
            if (typeof uVal !== 'number' || isNaN(uVal) || !isFinite(uVal)) return { isCorrect: false };
            const tol = 1e-5 * Math.max(1, abs(cVal));
            return { isCorrect: abs(uVal - cVal) <= tol };
        } catch (e) {
            return { isCorrect: false, error: 'eval_error' };
        }
    }

    // Indefinite integral: reject non-constant C (e.g. C*x or C inside a function)
    if (hasConstC) {
        return {
            isCorrect: false,
            error: 'nonconstant_c',
            message: 'The constant of integration C must be an added constant (such as + C), not multiplied by or dependent on the variable.'
        };
    }

    // Reject unexpected variables (ignore malformed function-like tokens, which are parse errors)
    const fnPrefixRe = /^(?:arcsin|arctan|arccos|asin|atan|acos|sqrt|sinh|cosh|tanh|sin|cos|tan|sec|csc|cot|ln|log|abs|exp)/i;
    const unexpectedVars = freeSyms.filter(sym => sym !== prob.varName);
    if (unexpectedVars.length > 0) {
        if (unexpectedVars.some(sym => fnPrefixRe.test(sym))) {
            return { isCorrect: false, error: 'parse_error' };
        }
        return {
            isCorrect: false,
            error: 'wrong_variable',
            wrongVar: unexpectedVars[0],
            expectedVar: prob.varName,
            message: `Check your variable of integration: this integral is in terms of "${prob.varName}", not "${unexpectedVars[0]}".`
        };
    }

    // For indefinite integrals, F_user(x) - F_correct(x) must be constant across test points!
    const testPoints = [0.4, 1.2, 1.7, 2.3, 2.9, 3.6, 4.3, 5.1];
    const diffs = [];
    let maxCorrectScale = 1;
    for (const pt of testPoints) {
        const scope = { [prob.varName]: pt };
        try {
            const uVal = userCode.evaluate(scope);
            const cVal = correctCode.evaluate(scope);
            if (typeof cVal !== 'number' || isNaN(cVal) || !isFinite(cVal)) continue;
            if (typeof uVal !== 'number' || isNaN(uVal) || !isFinite(uVal)) continue;
            maxCorrectScale = Math.max(maxCorrectScale, abs(cVal));
            diffs.push(uVal - cVal);
        } catch (e) {
            continue;
        }
    }
    if (diffs.length < 3) return { isCorrect: false, error: 'eval_error' };
    const baseDiff = diffs[0];
    // Scale tolerance by the true antiderivative's magnitude (not baseDiff, so typing a huge constant can't cheat)
    const tol = 1e-4 * maxCorrectScale;
    for (let i = 1; i < diffs.length; i++) {
        if (abs(diffs[i] - baseDiff) > tol) {
            return { isCorrect: false };
        }
    }
    return { isCorrect: true };
}

// Rendering
window.updateLivePreview = function () {
    const inp = document.getElementById('answer-input');
    const prev = document.getElementById('live-preview');
    if (!inp || !prev) return;
    const raw = inp.value.trim();
    if (!raw) {
        prev.innerHTML = '';
        prev.classList.remove('visible');
        return;
    }
    try {
        const isDef = !!(state.problem && state.problem.isDefinite);
        let norm = normalizeIntegralInput(raw, { isDefinite: isDef });
        if (!norm) { prev.innerHTML = ''; prev.classList.remove('visible'); return; }
        const hasC = !isDef && (/[+\-]\s*c(?:_?\d+)?\s*$/i.test(raw) || /^[+-]?\s*c(?:_?\d+)?\s*\+/i.test(raw));
        const node = math.parse(norm);
        const tex = node.toTex({ parenthesis: 'auto' }) + (hasC ? ' + C' : '');
        prev.innerHTML = `<span class="live-preview-label">Preview:</span> ${katex.renderToString(tex, { throwOnError: false })}`;
        prev.classList.add('visible');
    } catch (e) {
        prev.innerHTML = `<span class="live-preview-label">Preview:</span> <span class="live-preview-pending">...</span>`;
        prev.classList.add('visible');
    }
};

function announceStatus(msg) {
    const el = document.getElementById('sr-status');
    if (el && msg) el.textContent = msg;
}

function render() {
    const existingInput = document.getElementById('answer-input');
    let savedSelStart = null;
    let savedSelEnd = null;
    if (existingInput && !state.waitingForNext && !state.focusPending) {
        state.currentInput = existingInput.value;
        if (document.activeElement === existingInput) {
            savedSelStart = existingInput.selectionStart;
            savedSelEnd = existingInput.selectionEnd;
        }
    }

    const xpNeeded = getXpForLevel(state.level);
    const xpPercent = Math.min(100, Math.floor((state.xp / xpNeeded) * 100));
    const animateCard = state.problemAnimate;
    state.problemAnimate = false;

    const app = document.getElementById('app');
    app.innerHTML = `
        <div id="sr-status" class="sr-only" aria-live="polite" aria-atomic="true"></div>
        <div class="header header-compact">
            <div class="header-title-row">
                <h1>Integral Practice <span class="version-badge">v${APP_VERSION}</span></h1>
                <p>Master your calculus skills</p>
            </div>
            <div class="header-stats-row">
                <div class="score-board">
                    <div>Score: <span class="stats-value">${state.score}</span></div>
                    <div>Streak: <span class="stats-value">${state.streak}</span></div>
                    ${state.totalSolved > 0 ? `<div>1st-Try: <span class="stats-value">${state.firstAttemptCorrect}/${state.totalSolved}</span></div>` : ''}
                    ${state.timerActive ? `<div>Time: <span class="stats-value" id="timer-display" style="color: ${state.timeLeft <= 10 ? '#ef4444' : ''}">${Math.floor(state.timeLeft / 60)}:${(state.timeLeft % 60).toString().padStart(2, '0')}</span></div>` : ''}
                </div>
                <div class="stats-board">
                    <div>Mode Best: <span>${getActiveModeHighScore()}</span></div>
                    <div>Overall Best: <span>${state.highScore}</span></div>
                    <div>Max Streak: <span>${state.maxStreak}</span></div>
                </div>
            </div>
        </div>

        ${state.mode === 'career' ? `
        <div class="xp-bar-container">
            <div class="xp-bar-fill" style="width: ${xpPercent}%"></div>
            <div class="xp-bar-text">Level ${state.level} &mdash; ${state.xp}/${xpNeeded} XP</div>
        </div>
        ` : ''}

        <div class="workspace-grid">
        <aside class="glass-card controls-sidebar">
            <div class="options-panel sidebar-options">
                <div class="options-section">
                    <h3>Game Mode</h3>
                    <div class="radio-group">
                        <label>
                            <input type="radio" name="mode" value="practice" ${state.mode === 'practice' ? 'checked' : ''} onchange="setMode('practice')">
                            Practice
                        </label>
                        <label>
                            <input type="radio" name="mode" value="quiz" ${state.mode === 'quiz' ? 'checked' : ''} onchange="setMode('quiz')">
                            Quiz (Multiple Choice)
                        </label>
                        <label>
                            <input type="radio" name="mode" value="career" ${state.mode === 'career' ? 'checked' : ''} onchange="setMode('career')">
                            Career (XP &amp; Levels)
                        </label>
                        <label>
                            <input type="radio" name="mode" value="timeAttack" ${state.mode === 'timeAttack' ? 'checked' : ''} onchange="setMode('timeAttack')">
                            Timed Mode
                        </label>
                        <label>
                            <input type="radio" name="mode" value="ruleIdentification" ${state.mode === 'ruleIdentification' ? 'checked' : ''} onchange="setMode('ruleIdentification')">
                            Technique ID
                        </label>
                    </div>
                    <p class="mode-desc">${escapeHtml(MODE_DESCRIPTIONS[state.mode] || '')}</p>
                </div>
                <div class="options-section">
                    <h3>Topics</h3>
                    <div class="checkbox-group">
                        ${Object.keys(state.rules).map(rule => {
        const reqLvl = RULE_REQS[rule] || 1;
        const careerLocked = state.mode === 'career' && state.level < reqLvl;
        const tidHidden = state.mode === 'ruleIdentification' && rule === 'definite';
        const isLocked = careerLocked || tidHidden;
        const tag = tidHidden ? '(N/A)' : (careerLocked ? `(Lvl ${reqLvl})` : '');
        return `
                            <label class="${isLocked ? 'locked' : ''}" ${isLocked ? 'aria-disabled="true"' : ''}>
                                <input type="checkbox" id="rule-${rule}" ${state.rules[rule] && !isLocked ? 'checked' : ''} ${isLocked ? 'disabled aria-disabled="true"' : ''} onchange="toggleRule('${rule}')">
                                ${RULE_LABELS[rule]} ${tag ? `<span class="rule-tag">${tag}</span>` : ''}
                            </label>`;
    }).join('')}
                    </div>
                    ${state.ruleError ? `<div id="rule-error" class="rule-error" role="alert">${escapeHtml(state.ruleError)}</div>` : ''}
                </div>
                <div class="options-section">
                    <h3>Difficulty</h3>
                    <div class="radio-group">
                        ${['easy', 'medium', 'hard', 'very hard'].map(diff => {
        const reqLvl = diff === 'medium' ? 3 : (diff === 'hard' ? 5 : (diff === 'very hard' ? 8 : 1));
        const isLocked = state.mode === 'career' && state.level < reqLvl;
        return `
                            <label class="${isLocked ? 'locked' : ''}" ${isLocked ? 'aria-disabled="true"' : ''}>
                                <input type="radio" name="difficulty" value="${diff}" ${state.difficulty === diff ? 'checked' : ''} ${isLocked ? 'disabled aria-disabled="true"' : ''} onchange="setDifficulty('${diff}')">
                                ${diff.charAt(0).toUpperCase() + diff.slice(1)} ${isLocked ? `<span class="rule-tag">(Lvl ${reqLvl})</span>` : ''}
                            </label>`;
    }).join('')}
                    </div>
                </div>
                ${state.mode === 'practice' ? `
                <div class="options-section">
                    <h3>Practice Timer</h3>
                    <p class="timer-subdesc">Optional personal countdown during untimed Practice.</p>
                    <div class="timer-controls">
                        <label for="timer-input" class="sr-only">Practice timer duration in minutes (1 to 60)</label>
                        <input type="number" id="timer-input" aria-label="Practice timer minutes" min="1" max="60" placeholder="1-60m" value="${state.practiceTimeLimit || ''}">
                        <button class="btn btn-secondary btn-sm" onclick="startTimer()">Start</button>
                        ${state.timerActive ? `<button class="btn btn-ghost-danger btn-sm" onclick="stopTimer()">Stop</button>` : ''}
                    </div>
                    ${state.timerError ? `<div id="timer-error" class="timer-error">${escapeHtml(state.timerError)}</div>` : '<div id="timer-error" class="timer-error"></div>'}
                </div>
                ` : ''}
                ${state.pendingSettingsNote ? `<div class="pending-settings-note" role="status">${escapeHtml(state.pendingSettingsNote)}</div>` : ''}
            </div>
        </aside>

        <section class="practice-column">
        ${state.mode === 'timeAttack' && state.timeAttackReady ? `
        <div class="glass-card ta-ready-card">
            <h2>Timed Mode</h2>
            <p>You start with <strong>${TA_START_SECONDS} seconds</strong>. Each correct answer adds bonus time (<strong>+${TIME_ATTACK_BONUS[state.difficulty] || 45}s</strong> on ${state.difficulty.charAt(0).toUpperCase() + state.difficulty.slice(1)}). Choose your topics and difficulty on the left, then click <strong>Start Timed Mode</strong> when ready.</p>
            <button class="btn btn-primary" id="btn-start-ta" onclick="startTimeAttack()">Start Timed Mode</button>
        </div>
        ` : state.gameOver ? `
        <div class="glass-card ta-gameover-card">
            <h2 class="ta-gameover-title${state.timeUp ? ' is-timeup' : ''}">${state.timeUp ? "TIME'S UP!" : (state.mode === 'timeAttack' ? "TIMED MODE ENDED" : "GAME OVER")}</h2>
            <div class="ta-summary-stats">
                <div><span class="ta-stat-label">Final Score</span><strong>${state.score}</strong></div>
                <div><span class="ta-stat-label">Round Best Streak</span><strong>${state.roundMaxStreak}</strong></div>
                <div><span class="ta-stat-label">All-Time Best</span><strong>${state.mode === 'timeAttack' ? state.taHighScore : state.highScore}</strong></div>
            </div>
            <button class="btn btn-primary ta-play-again-btn" onclick="restartGame()">Play Again</button>
            ${state.missedProblems.length > 0 ? `
            <div class="ta-misses">
                <h3>Review Missed Problems (${state.missedProblems.length})</h3>
                ${state.missedProblems.map((mp, idx) => `
                    <div class="ta-miss-item">
                        <div class="ta-miss-q">${idx + 1}. ${katex.renderToString(mp.tex, { throwOnError: false })}</div>
                        <div class="ta-miss-a">
                            <span class="ta-miss-yours">Yours: <code>${escapeHtml(mp.userAnswer)}</code></span>
                            <span class="ta-miss-correct">Answer: ${katex.renderToString(mp.correctTex, { throwOnError: false })}</span>
                        </div>
                        ${mp.steps && mp.steps.length > 0 ? `
                        <details class="ta-miss-steps">
                            <summary>Show worked steps</summary>
                            <div class="ta-miss-steps-body">
                                ${mp.steps.map(st => `<div class="step-item">${renderInlineMath(st)}</div>`).join('')}
                            </div>
                        </details>
                        ` : ''}
                    </div>
                `).join('')}
            </div>
            ` : `<p class="ta-perfect-msg">Perfect round &mdash; no missed problems!</p>`}
        </div>
        ` : `
        <div class="glass-card${animateCard ? ' fade-in' : ''}">
            <div class="practice-area">
                ${state.problem && state.problem.challengeTag ? `<div class="challenge-badge">${escapeHtml(state.problem.challengeTag)}</div>` : ''}
                ${state.problem && state.problem.prompt ? `<p class="problem-prompt">${escapeHtml(state.problem.prompt)}</p>` : ''}
                <div class="problem-container" id="math-display">
                    <!-- KaTeX renders here -->
                </div>

                ${state.mode === 'ruleIdentification' ? `
                ${state.waitingForNext ? `
                <div class="submitted-answer-preview">
                    <span class="preview-label">Your Submitted Answer:</span>
                    <code class="preview-text">${escapeHtml(state.currentInput)}</code>
                </div>
                ` : ''}
                <div class="input-group tid-group">
                    ${TECHNIQUE_ID_KEYS.map((r) => `
                    <button type="button" class="btn tid-btn ${state.selectedRule === r ? 'selected' : ''}" onclick="selectRule('${r}')" aria-pressed="${state.selectedRule === r ? 'true' : 'false'}" ${state.waitingForNext ? 'disabled' : ''}>${TECHNIQUE_ID_LABELS[r]}</button>
                    `).join('')}
                </div>
                <p class="kbd-hint">Tip: press <code>1</code>&ndash;<code>4</code> to choose a technique, then <code>Enter</code> to check.</p>
                ` : state.mode === 'quiz' ? `
                ${state.waitingForNext ? `
                <div class="submitted-answer-preview">
                    <span class="preview-label">Your Submitted Answer:</span>
                    <code class="preview-text">${escapeHtml(state.currentInput)}</code>
                </div>
                ` : ''}
                <div class="quiz-options-container" role="radiogroup" aria-label="Answer choices">
                    ${state.problem && state.problem.quizData ? state.problem.quizData.options.map(opt => {
        const isSelected = state.selectedQuizOption === opt.id;
        const isCorrect = state.waitingForNext && opt.id === state.problem.quizData.correctOptionId;
        const isWrongSelected = state.waitingForNext && isSelected && !isCorrect;
        const statusClass = isCorrect ? 'correct-opt' : (isWrongSelected ? 'wrong-opt' : (isSelected ? 'selected-opt' : ''));
        return `
                        <button type="button"
                                role="radio"
                                aria-checked="${isSelected ? 'true' : 'false'}"
                                aria-pressed="${isSelected ? 'true' : 'false'}"
                                class="quiz-option-card ${statusClass}"
                                onclick="selectQuizOption('${opt.id}')"
                                ondblclick="selectQuizOption('${opt.id}'); handleSubmit();"
                                ${state.waitingForNext ? 'disabled' : ''}
                                id="quiz-opt-${opt.id}">
                            <span class="quiz-opt-letter">${opt.id}</span>
                            <div class="quiz-opt-body" id="quiz-opt-content-${opt.id}">
                                ${opt.isNone ? '<span class="none-of-above-text">None of the above</span>' : ''}
                            </div>
                            ${isCorrect ? '<span class="quiz-opt-badge check">✓</span>' : ''}
                            ${isWrongSelected ? '<span class="quiz-opt-badge cross">✗</span>' : ''}
                        </button>`;
    }).join('') : ''}
                </div>
                <p class="kbd-hint">Tip: press <code>A</code>&ndash;<code>E</code> (or <code>1</code>&ndash;<code>5</code>) to choose, then <code>Enter</code> to check.</p>
                ` : `
                <div class="input-group">
                    ${state.waitingForNext ? `
                    <div class="submitted-answer-preview">
                        <span class="preview-label">Your Submitted Answer:</span>
                        <code class="preview-text">${escapeHtml(state.currentInput)}</code>
                    </div>
                    ` : ''}
                    <label for="answer-input" class="sr-only">Your integral answer</label>
                    <input type="text"
                           id="answer-input"
                           aria-label="Your integral answer"
                           placeholder="${state.problem && state.problem.isDefinite ? 'e.g. 12 or e - 1' : `e.g. 2${(state.problem && state.problem.varName) || 'x'}^3 + ln|${(state.problem && state.problem.varName) || 'x'}| + C`}"
                           autocomplete="off"
                           autocapitalize="off"
                           autocorrect="off"
                           spellcheck="false"
                           value="${escapeHtml(state.currentInput || '')}"
                           ${state.waitingForNext ? 'readonly tabindex="-1"' : ''}
                           class="${state.waitingForNext ? 'input-success' : (state.feedbackClass === 'incorrect' ? 'input-error' : '')}"
                           oninput="updateLivePreview()"
                           onkeydown="if(event.key==='Enter') handleSubmit()" />
                    <div id="live-preview" class="live-preview" aria-live="polite"></div>
                    <details class="type-help">
                        <summary>How to type answers</summary>
                        <div class="type-help-grid">
                            <span><code>x^3</code> &rarr; power</span>
                            <span><code>sqrt(x)</code> &rarr; square root</span>
                            <span><code>x^(1/3)</code> &rarr; cube root</span>
                            <span><code>e^(2x)</code> &rarr; exponential</span>
                            <span><code>ln|x|</code> or <code>ln(abs(x))</code> &rarr; natural log</span>
                            <span><code>|x|</code> or <code>abs(x)</code> &rarr; absolute value</span>
                            <span><code>(3/4)*x^2</code> &rarr; fraction</span>
                            <span><code>pi</code>, <code>e</code> &rarr; constants</span>
                            <span><code>+ C</code> &rarr; constant (reminded if omitted)</span>
                        </div>
                    </details>
                </div>
                `}

                <div class="actions">
                    ${!state.waitingForNext ? `
                    <button class="btn btn-primary" id="submit-btn" onclick="handleSubmit()">Check Answer</button>
                    ${state.mode === 'practice' || state.mode === 'career' || state.mode === 'quiz' ? `
                    <button class="btn btn-secondary" id="skip-btn" onclick="skipProblem()">Skip</button>
                    <button class="btn btn-ghost-warn" id="hint-btn" onclick="showNextHint()" ${state.problem && state.hintsRevealed >= (state.problem.hints ? state.problem.hints.length : 3) ? 'disabled' : ''}>Hint${state.problem && state.hintsRevealed > 0 ? ` (${state.hintsRevealed}/${state.problem.hints.length})` : ''}</button>
                    <button class="btn btn-ghost-danger" id="solution-btn" onclick="showAllSteps()">Show Solution</button>
                    ` : `
                    <button class="btn btn-secondary" id="skip-btn" onclick="skipProblem()">Skip</button>
                    ${state.mode === 'timeAttack' ? `<button class="btn btn-ghost-danger" id="end-ta-btn" onclick="endTimedMode()">End Timed Mode</button>` : ''}
                    `}
                    ` : `
                    <button class="btn btn-primary btn-next" id="next-btn" onclick="nextProblem()">
                        Next Problem &rarr; <span class="key-hint">[Enter]</span>
                    </button>
                    `}
                </div>

                <div id="feedback-msg" class="feedback ${state.feedbackClass}" aria-live="polite" role="status">${state.feedbackText}</div>

                <div id="hints-container" class="hints-container" style="display: ${state.hintsRevealed > 0 && state.problem && state.problem.hints ? 'block' : 'none'};">
                    ${state.problem && state.problem.hints ? state.problem.hints.slice(0, state.hintsRevealed).map((h, idx) => `
                        <div class="hint-item${idx >= state.prevHintsRevealed ? ' fade-in' : ''}">${renderInlineMath(h)}</div>
                    `).join('') : ''}
                </div>

                <div id="steps-container" class="steps-container" style="display: ${state.stepsRevealed > 0 ? 'block' : 'none'};">
                    <h3 class="steps-heading">Step-by-Step Guidance:</h3>
                    <ul class="steps-list">
                        ${state.problem ? state.problem.steps.slice(0, state.stepsRevealed).map((step, idx) => {
        const htmlStep = step.replace(/\$(.*?)\$/g, (_, math) => {
            return katex.renderToString(math.trim(), { throwOnError: false });
        });
        return `<li class="step-item${idx >= state.prevStepsRevealed ? ' fade-in' : ''}">${htmlStep}</li>`;
    }).join('') : ''}
                    </ul>
                </div>
            </div>
        </div>
        `}

        </section>
        </div>
    `;

    if (state.problem && !state.gameOver && !(state.mode === 'timeAttack' && state.timeAttackReady)) {
        const display = document.getElementById('math-display');
        if (display) katex.render(state.problem.tex, display, { throwOnError: false, displayMode: true });
        if (state.mode === 'quiz' && state.problem.quizData) {
            state.problem.quizData.options.forEach(opt => {
                if (!opt.isNone) {
                    const optEl = document.getElementById(`quiz-opt-content-${opt.id}`);
                    if (optEl) katex.render(opt.text, optEl, { throwOnError: false, displayMode: true });
                }
            });
        }
    }

    const shouldFocusEnd = Boolean(state.focusPending);
    state.focusPending = false;
    const requestedFocus = state.focusTarget;
    state.focusTarget = null;
    if (requestedFocus) {
        const targetEl = document.getElementById(requestedFocus);
        if (targetEl && !targetEl.disabled) {
            targetEl.focus();
        } else {
            const fallback = document.getElementById('answer-input') || document.getElementById('next-btn');
            if (fallback && !fallback.disabled) fallback.focus();
        }
    } else if (state.waitingForNext && !state.gameOver) {
        const nextBtn = document.getElementById('next-btn');
        if (nextBtn) nextBtn.focus();
    } else if (!state.waitingForNext && !state.gameOver && !(state.mode === 'timeAttack' && state.timeAttackReady) && state.mode !== 'ruleIdentification' && state.mode !== 'quiz') {
        const input = document.getElementById('answer-input');
        if (input) {
            input.focus();
            try {
                if (savedSelStart !== null && savedSelEnd !== null && !shouldFocusEnd) {
                    input.setSelectionRange(savedSelStart, savedSelEnd);
                } else {
                    const len = input.value.length;
                    input.setSelectionRange(len, len);
                }
            } catch (e) { }
        }
    }
    state.prevHintsRevealed = state.hintsRevealed;
    state.prevStepsRevealed = state.stepsRevealed;
}

function clearTimerInterval() {
    if (timerIntervalId) {
        clearInterval(timerIntervalId);
        timerIntervalId = null;
    }
    state.timerActive = false;
    state.deadline = 0;
}
window.stopTimer = function () {
    clearTimerInterval();
    render();
};
window.startTimer = function () {
    const inp = document.getElementById('timer-input');
    const rawVal = inp ? inp.value.trim() : '';
    const mins = parseInt(rawVal, 10);
    if (!rawVal || isNaN(mins) || mins < 1 || mins > 60) {
        state.timerError = 'Enter a whole number between 1 and 60 minutes.';
        const errEl = document.getElementById('timer-error');
        if (errEl) errEl.textContent = state.timerError;
        return;
    }
    const secs = mins * 60;
    state.timerError = '';
    clearTimerInterval();
    state.practiceTimeLimit = mins;
    state.deadline = Date.now() + secs * 1000;
    state.timeLeft = secs;
    state.warnedLowTime = false;
    state.timerActive = true;
    timerIntervalId = setInterval(() => {
        if (!state.timerActive) return;
        state.timeLeft = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
        const td = document.getElementById('timer-display');
        if (state.timeLeft <= 0) {
            clearTimerInterval();
            state.feedbackText = "Time's up for this timer!";
            state.feedbackClass = 'incorrect';
            render();
            announceStatus("Time's up for this timer.");
        } else {
            if (state.timeLeft <= 10 && !state.warnedLowTime) {
                state.warnedLowTime = true;
                announceStatus('10 seconds remaining.');
            }
            if (td) {
                td.textContent = `${Math.floor(state.timeLeft / 60)}:${(state.timeLeft % 60).toString().padStart(2, '0')}`;
                td.style.color = state.timeLeft <= 10 ? '#ef4444' : '';
            }
        }
    }, 1000);
    render();
};

window.nextProblem = function () {
    state.waitingForNext = false;
    state.scoredCurrentProblem = false;
    state.attemptsOnCurrent = 0;
    state.solutionRevealed = false;
    state.pendingSettingsNote = '';
    state.hintsRevealed = 0;
    state.prevHintsRevealed = 0;
    state.focusPending = true;
    state.feedbackText = '';
    state.feedbackClass = '';
    state.stepsRevealed = 0;
    state.prevStepsRevealed = 0;
    state.problemAnimate = true;
    state.selectedRule = null;
    state.selectedQuizOption = null;
    state.currentInput = '';
    state.problem = generateProblem();
    render();
};

window.showNextHint = function () {
    if (!state.problem || !state.problem.hints) return;
    if (state.hintsRevealed >= state.problem.hints.length) return;
    state.hintsRevealed++;
    state.focusTarget = 'hint-btn';
    render();
};

window.showAllSteps = function () {
    if (!state.problem) return;
    state.stepsRevealed = state.problem.steps.length;
    state.solutionRevealed = true;
    state.streak = 0;
    render();
};

window.toggleRule = function (rule) {
    if (state.mode === 'career' && state.level < (RULE_REQS[rule] || 1)) return;
    if (state.mode === 'ruleIdentification' && rule === 'definite') return;
    state.ruleError = '';
    state.rules[rule] = !state.rules[rule];
    if (!Object.values(state.rules).some(v => v)) {
        state.rules[rule] = true;
        state.ruleError = 'At least one technique must stay selected.';
        render();
        return;
    }
    state.modeRules[state.mode] = { ...state.rules };
    saveSettings();
    const hasDraft = !state.waitingForNext && !state.gameOver && state.currentInput && state.currentInput.trim().length > 0 && state.mode !== 'quiz' && state.mode !== 'ruleIdentification';
    if (state.problem && !state.rules[state.problem.rule]) {
        if (hasDraft) {
            state.pendingSettingsNote = 'Topic change saved — it will apply to the next problem so your current answer is not lost.';
            render();
        } else {
            nextProblem();
        }
    } else {
        render();
    }
};

window.selectRule = function (rule) {
    if (state.gameOver || state.waitingForNext) return;
    state.selectedRule = rule;
    render();
};

window.selectQuizOption = function (optId) {
    if (state.gameOver || state.waitingForNext) return;
    state.selectedQuizOption = optId;
    render();
};

window.setDifficulty = function (diff) {
    state.difficulty = diff;
    saveSettings();
    const hasDraft = !state.waitingForNext && !state.gameOver && state.currentInput && state.currentInput.trim().length > 0 && state.mode !== 'quiz' && state.mode !== 'ruleIdentification';
    if (hasDraft) {
        state.pendingSettingsNote = `Difficulty set to ${diff.charAt(0).toUpperCase() + diff.slice(1)} — it will apply to the next problem so your current answer is not lost.`;
        render();
        return;
    }
    nextProblem();
};

window.skipProblem = function () {
    if (state.mode === 'timeAttack' && state.timerActive && state.problem && !state.gameOver) {
        state.missedProblems.push({
            tex: state.problem.tex,
            userAnswer: '(skipped)',
            correctTex: state.problem.correctTex,
            steps: state.problem.steps || []
        });
        state.streak = 0;
    }
    nextProblem();
};

window.setMode = function (mode) {
    // Save current mode's topic selections before switching
    state.modeRules[state.mode] = { ...state.rules };
    state.mode = mode;
    state.rules = { ...(state.modeRules[mode] || state.rules) };
    if (mode === 'career') {
        for (const r in RULE_REQS) {
            if (state.level < RULE_REQS[r]) state.rules[r] = false;
        }
        if (!Object.values(state.rules).some(v => v)) state.rules.basic = true;
    }
    if (mode === 'ruleIdentification') {
        state.rules.definite = false;
    }
    if (!Object.values(state.rules).some(v => v)) state.rules.basic = true;
    state.modeRules[mode] = { ...state.rules };
    state.timerError = '';
    state.pendingSettingsNote = '';
    saveSettings();
    clearTimerInterval();
    restartGame();
};

function timeAttackTick() {
    if (!state.timerActive || state.mode !== 'timeAttack') return;
    state.timeLeft = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
    if (state.timeLeft <= 0) {
        clearTimerInterval();
        state.gameOver = true;
        state.timeUp = true;
        render();
        announceStatus(`Time's up. Final score ${state.score}.`);
    } else {
        if (state.timeLeft <= 10 && !state.warnedLowTime) {
            state.warnedLowTime = true;
            announceStatus('10 seconds remaining.');
        } else if (state.timeLeft > 10 && state.warnedLowTime) {
            state.warnedLowTime = false;
        }
        const td = document.getElementById('timer-display');
        if (td) {
            td.textContent = `${Math.floor(state.timeLeft / 60)}:${(state.timeLeft % 60).toString().padStart(2, '0')}`;
            td.style.color = state.timeLeft <= 10 ? '#ef4444' : '';
        }
    }
}

window.startTimeAttack = function () {
    state.score = 0;
    state.streak = 0;
    state.roundMaxStreak = 0;
    state.firstAttemptCorrect = 0;
    state.totalSolved = 0;
    state.missedProblems = [];
    state.gameOver = false;
    state.timeUp = false;
    state.timeAttackReady = false;
    state.warnedLowTime = false;
    clearTimerInterval();
    state.deadline = Date.now() + TA_START_SECONDS * 1000;
    state.timeLeft = TA_START_SECONDS;
    state.timerActive = true;
    timerIntervalId = setInterval(timeAttackTick, 1000);
    nextProblem();
};

window.endTimedMode = function () {
    if (state.mode !== 'timeAttack') return;
    clearTimerInterval();
    saveStats();
    state.gameOver = true;
    state.timeUp = false;
    render();
    announceStatus(`Timed Mode ended. Final score ${state.score}.`);
};

window.restartGame = function () {
    state.score = 0;
    state.streak = 0;
    state.roundMaxStreak = 0;
    state.firstAttemptCorrect = 0;
    state.totalSolved = 0;
    state.missedProblems = [];
    state.gameOver = false;
    state.timeUp = false;
    state.warnedLowTime = false;
    clearTimerInterval();
    if (state.mode === 'timeAttack') {
        state.timeAttackReady = true;
        state.timeLeft = TA_START_SECONDS;
        state.feedbackText = '';
        state.feedbackClass = '';
        render();
        return;
    }
    state.timeAttackReady = false;
    nextProblem();
};

window.handleSubmit = function () {
    if (state.waitingForNext || state.scoredCurrentProblem || state.gameOver || !state.problem) return;

    let isCorrect = false;
    let rawInput = '';
    let checkRes = null;

    if (state.mode === 'ruleIdentification') {
        if (!state.selectedRule) return;
        rawInput = TECHNIQUE_ID_LABELS[state.selectedRule] || RULE_LABELS[state.selectedRule];
        state.currentInput = rawInput;
        isCorrect = (state.problem.rules || [state.problem.rule]).includes(state.selectedRule);
    } else if (state.mode === 'quiz') {
        if (!state.selectedQuizOption) {
            state.feedbackText = '✗ Please select an option (A, B, C, D, or E) first.';
            state.feedbackClass = 'incorrect';
            render();
            return;
        }
        const chosen = state.problem.quizData.options.find(o => o.id === state.selectedQuizOption);
        isCorrect = state.selectedQuizOption === state.problem.quizData.correctOptionId;
        rawInput = `Option (${chosen.id})`;
        state.currentInput = rawInput;
    } else {
        const inputEl = document.getElementById('answer-input');
        if (!inputEl || !inputEl.value.trim()) return;
        rawInput = inputEl.value;
        state.currentInput = rawInput;
        checkRes = checkIntegralAnswer(rawInput, state.problem);
        if (checkRes.error === 'parse_error') {
            state.feedbackText = '✗ Could not parse your expression. Check parentheses and syntax.';
            state.feedbackClass = 'incorrect';
            const fb = document.getElementById('feedback-msg');
            if (fb) { fb.innerHTML = state.feedbackText; fb.className = 'feedback incorrect'; }
            inputEl.classList.remove('input-success');
            inputEl.classList.add('input-error');
            return;
        }
        if (checkRes.error === 'definite_has_c' || checkRes.error === 'nonconstant_c' || checkRes.error === 'wrong_variable') {
            state.attemptsOnCurrent++;
            state.feedbackText = `✗ ${escapeHtml(checkRes.message)}`;
            state.feedbackClass = 'incorrect';
            const fb = document.getElementById('feedback-msg');
            if (fb) { fb.innerHTML = state.feedbackText; fb.className = 'feedback incorrect'; }
            inputEl.classList.remove('input-success');
            inputEl.classList.add('input-error');
            return;
        }
        isCorrect = checkRes.isCorrect;
    }

    if (isCorrect) {
        state.scoredCurrentProblem = true;
        const isTypedIndef = !state.problem.isDefinite && state.mode !== 'quiz' && state.mode !== 'ruleIdentification';
        const hasAnyC = /[+\-]\s*c(?:_?\d+)?\s*$/i.test(rawInput.trim()) || /^[+-]?\s*c(?:_?\d+)?\s*\+/i.test(rawInput.trim());
        const missingC = isTypedIndef && !hasAnyC;
        const cNote = missingC ? '<div class="c-reminder">&#9888; Don\'t forget <strong>+ C</strong> for indefinite integrals!</div>' : '';
        const missingAbs = isTypedIndef && state.problem.correctExpr && state.problem.correctExpr.includes('abs(') && !/\||abs\s*\(/i.test(rawInput);
        const absNote = missingAbs ? `<div class="c-reminder">Tip: the textbook form is <strong>ln|${state.problem.varName}|</strong> (with absolute value bars).</div>` : '';
        const quizNoneReveal = (state.mode === 'quiz' && state.problem.quizData && state.problem.quizData.isNoneCorrect)
            ? `<div class="quiz-none-reveal">None of A&ndash;D matched &mdash; the true answer is ${katex.renderToString(state.problem.correctTex, { throwOnError: false })}</div>`
            : '';
        const techNote = state.mode === 'ruleIdentification'
            ? `<div class="tech-explain">${TECHNIQUE_EXPLANATIONS[state.problem.rule] || ''}</div>`
            : '';

        if (state.solutionRevealed) {
            state.feedbackText = `✓ Correct! (After viewing solution &mdash; no point or XP awarded.)${quizNoneReveal}${cNote}${absNote}${techNote}`;
        } else {
            state.score++;
            state.streak++;
            state.totalSolved++;
            if (state.attemptsOnCurrent === 0 && state.hintsRevealed === 0) {
                state.firstAttemptCorrect++;
            }
            if (state.streak > state.roundMaxStreak) state.roundMaxStreak = state.streak;
            let xpNote = '';
            if (state.mode === 'career') {
                const xpGain = state.difficulty === 'easy' ? 10 : (state.difficulty === 'medium' ? 20 : (state.difficulty === 'hard' ? 30 : 50));
                state.xp += xpGain;
                while (state.xp >= getXpForLevel(state.level)) {
                    state.xp -= getXpForLevel(state.level);
                    state.level++;
                }
                xpNote = ` (+${xpGain} XP)`;
            }
            const completionTag = state.hintsRevealed > 0
                ? ' (With hints)'
                : (state.attemptsOnCurrent > 0 ? ' (After retry)' : ' (First attempt)');
            saveStats();
            state.feedbackText = `✓ Correct!${completionTag}${xpNote}${quizNoneReveal}${cNote}${absNote}${techNote}`;
        }
        // Timed Mode: add difficulty-based time bonus and auto-advance immediately without showing full solution
        if (state.mode === 'timeAttack') {
            const bonus = state.solutionRevealed ? 0 : (TIME_ATTACK_BONUS[state.difficulty] || 45);
            if (bonus > 0) {
                state.deadline += bonus * 1000;
                state.timeLeft = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
            }
            state.lastSubmitTime = Date.now();
            nextProblem();
            state.feedbackText = bonus > 0 ? `✓ Correct! +${bonus}s` : '✓ Correct!';
            state.feedbackClass = 'correct';
            const fb = document.getElementById('feedback-msg');
            if (fb) { fb.innerHTML = state.feedbackText; fb.className = 'feedback correct'; }
            announceStatus(bonus > 0 ? `Correct. Plus ${bonus} seconds. Score ${state.score}.` : `Correct. Score ${state.score}.`);
            return;
        }
        state.feedbackClass = 'correct';
        state.waitingForNext = true;
        state.stepsRevealed = state.problem.steps.length;
        state.lastSubmitTime = Date.now();
        render();
        announceStatus(`Correct. Score ${state.score}, streak ${state.streak}.`);
    } else {
        state.streak = 0;
        state.attemptsOnCurrent++;
        if (state.mode === 'timeAttack') {
            state.missedProblems.push({
                tex: state.problem.tex,
                userAnswer: rawInput,
                correctTex: state.problem.correctTex,
                steps: state.problem.steps || []
            });
            state.lastSubmitTime = Date.now();
            nextProblem();
            state.feedbackText = `✗ Missed "${escapeHtml(rawInput)}" — saved for review.`;
            state.feedbackClass = 'incorrect';
            const fb = document.getElementById('feedback-msg');
            if (fb) { fb.innerHTML = state.feedbackText; fb.className = 'feedback incorrect'; }
            announceStatus('Missed. Saved for review.');
            return;
        }
        if (state.mode === 'ruleIdentification') {
            const correctLabel = TECHNIQUE_ID_LABELS[state.problem.rule] || RULE_LABELS[state.problem.rule] || state.problem.rule;
            const detailHtml = buildTechniqueWrongDetail(state.problem);
            state.feedbackText = `The technique here is <strong>${escapeHtml(correctLabel)}</strong>.${detailHtml}`;
            state.feedbackClass = 'incorrect';
            state.waitingForNext = true;
            state.lastSubmitTime = Date.now();
            render();
            return;
        }
        let detailHtml = '';
        if (state.mode !== 'quiz') {
            detailHtml = buildWrongAnswerDetail(rawInput, state.problem);
        }
        state.feedbackText = `✗ <span class="wrong-answer-echo">"${escapeHtml(rawInput)}"</span> is incorrect. Try again!${detailHtml}`;
        state.feedbackClass = 'incorrect';
        const inputEl = document.getElementById('answer-input');
        const fb = document.getElementById('feedback-msg');
        if (inputEl && fb) {
            fb.innerHTML = state.feedbackText;
            fb.className = 'feedback incorrect';
            inputEl.classList.remove('input-success');
            inputEl.classList.add('input-error');
            inputEl.focus();
            // Update streak readout without remounting input
            const scoreBoardVals = document.querySelectorAll('.score-board .stats-value');
            if (scoreBoardVals.length >= 2) scoreBoardVals[1].textContent = '0';
        } else {
            render();
        }
    }
};

function renderSamplePage() {
    const params = new URLSearchParams(window.location.search);
    const perCell = Math.max(1, Math.min(30, parseInt(params.get('n') || '8', 10) || 8));
    const onlyRule = params.get('rule');
    const rules = Object.keys(RULE_LABELS).filter(r => !onlyRule || r === onlyRule);
    const diffs = ['easy', 'medium', 'hard', 'very hard'];

    let html = `
        <div style="max-width: 1400px; margin: 0 auto; padding: 1.5rem; color: #e2e8f0;">
            <h1 style="margin-bottom: 0.25rem;">Integral Problem Sampler</h1>
            <p style="color: #94a3b8; margin-top: 0;">
                ${perCell} problems per technique &amp; difficulty. Refresh for a new batch.
                <a href="${window.location.pathname}" style="color: #60a5fa;">Back to app</a>
            </p>
            <label class="sample-toggle-label">
                <input type="checkbox" id="sample-show-answers"> Show answers
            </label>`;

    for (const rule of rules) {
        html += `<h2 style="border-bottom: 1px solid #334155; padding-bottom: 0.3rem; margin-top: 2rem;">${RULE_LABELS[rule]}</h2>
            <div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 1rem;">`;
        for (const diff of diffs) {
            html += `<div style="background: rgba(30, 41, 59, 0.7); border: 1px solid #334155; border-radius: 8px; padding: 0.75rem; overflow-x: auto;">
                <h3 style="margin: 0 0 0.5rem; text-transform: capitalize; color: #93c5fd;">${diff}</h3>`;
            for (let i = 0; i < perCell; i++) {
                let probTex = '', ansTex = '', err = '';
                try {
                    const gen = generators[rule].generate('x', diff);
                    probTex = gen.isDefinite ? gen.tex : `\\int \\left(${gen.tex}\\right)\\,dx`;
                    ansTex = getCorrectTex(gen.steps, gen.antiTex);
                } catch (e) {
                    err = escapeHtml(e && e.message ? e.message : String(e));
                }
                html += `<div style="padding: 0.4rem 0; border-top: 1px dashed #334155;">
                    ${err
                        ? `<span style="color: #f87171;">Generator error: ${err}</span>`
                        : `<div class="sample-tex" data-tex="${escapeHtml(probTex)}"></div>
                           <div class="sample-ans" data-tex="${escapeHtml(ansTex)}" style="display: none; color: #86efac; font-size: 0.85em; margin-top: 0.2rem;"></div>`}
                </div>`;
            }
            html += `</div>`;
        }
        html += `</div>`;
    }
    html += `</div>`;

    const app = document.getElementById('app');
    app.innerHTML = html;
    app.querySelectorAll('.sample-tex, .sample-ans').forEach(el => {
        try { katex.render(el.dataset.tex, el, { throwOnError: false, displayMode: false }); }
        catch (e) { el.textContent = el.dataset.tex; }
    });
    const toggle = document.getElementById('sample-show-answers');
    toggle.addEventListener('change', () => {
        app.querySelectorAll('.sample-ans').forEach(el => { el.style.display = toggle.checked ? 'block' : 'none'; });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    if (new URLSearchParams(window.location.search).has('sample')) {
        renderSamplePage();
        return;
    }
    document.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') && e.target.id !== 'answer-input') return;
        if (e.key === 'Enter' && state.waitingForNext && !state.gameOver) {
            if (e.repeat || (Date.now() - (state.lastSubmitTime || 0) < 250)) { e.preventDefault(); return; }
            e.preventDefault();
            nextProblem();
            return;
        }
        if (state.mode === 'ruleIdentification' && !state.gameOver && !state.waitingForNext) {
            const idx = parseInt(e.key, 10) - 1;
            if (idx >= 0 && idx < TECHNIQUE_ID_KEYS.length) {
                window.selectRule(TECHNIQUE_ID_KEYS[idx]);
                return;
            }
        }
        if (state.mode === 'quiz' && !state.gameOver && !state.waitingForNext) {
            const k = e.key.toUpperCase();
            if (k === 'A' || k === '1') { window.selectQuizOption('A'); return; }
            if (k === 'B' || k === '2') { window.selectQuizOption('B'); return; }
            if (k === 'C' || k === '3') { window.selectQuizOption('C'); return; }
            if (k === 'D' || k === '4') { window.selectQuizOption('D'); return; }
            if (k === 'E' || k === '5') { window.selectQuizOption('E'); return; }
        }
    });
    loadSettings();
    restartGame();
});
