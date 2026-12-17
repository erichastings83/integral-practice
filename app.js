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
    try { localStorage.setItem(key, val); } catch (e) {}
}

const state = {
    rules: { basic: true, usub: true, parts: true, definite: true, combined: true },
    difficulty: 'easy',
    mode: 'practice',
    lives: 3,
    gameOver: false,
    timeUp: false,
    timeLeft: 0,
    practiceTimeLimit: 0,
    timerActive: false,
    problem: null,
    score: 0,
    streak: 0,
    highScore: getStoredInt('int_highScore', '0'),
    maxStreak: getStoredInt('int_maxStreak', '0'),
    taHighScore: getStoredInt('int_taHighScore', '0'),
    xp: getStoredInt('int_xp', '0'),
    level: getStoredInt('int_level', '1'),
    feedbackText: '',
    feedbackClass: '',
    waitingForNext: false,
    stepsRevealed: 0,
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

function getXpForLevel(lvl) {
    return lvl * 100;
}

function saveStats() {
    if (state.mode === 'timeAttack' && state.score > state.taHighScore) state.taHighScore = state.score;
    else if (state.mode !== 'timeAttack' && state.score > state.highScore) state.highScore = state.score;
    if (state.streak > state.maxStreak) state.maxStreak = state.streak;

    safeSetItem('int_highScore', state.highScore);
    safeSetItem('int_taHighScore', state.taHighScore);
    safeSetItem('int_maxStreak', state.maxStreak);
    safeSetItem('int_xp', state.xp);
    safeSetItem('int_level', state.level);
}

let timerIntervalId = null;

// Math & Fraction Utilities
const rnd = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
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
        body = `${af.n}${bodyTex}`;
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

            const pool = diff === 'easy'
                ? ['poly', 'poly', 'negpoly', 'invx', 'exp', 'trig', 'const']
                : (diff === 'medium'
                    ? ['poly', 'negpoly', 'fracpoly', 'negrad', 'invx', 'exp', 'trig', 'const', 'sympow']
                    : ['poly', 'negpoly', 'fracpoly', 'negrad', 'invx', 'exp', 'baseexp', 'trig', 'const', 'sympow', 'symcoeff']);

            for (let i = 0; i < numTerms; i++) {
                let kind = pool[rnd(0, pool.length - 1)];
                if (i === 0 && kind === 'const') kind = 'poly';

                if (kind === 'poly') {
                    const a = rnz(-6, 6);
                    const n = diff === 'easy' ? rnd(1, 4) : rnd(1, 6);
                    const F = frac(a, n + 1);
                    intTerms.push(fmtTermTex(frac(a), powTex(v, n)));
                    antiTerms.push(fmtTermTex(F, powTex(v, n + 1)));
                    exprParts.push(`(${a}*${v}^${n})`);
                    antiExprParts.push(`(${fracToExpr(F)}*${v}^${n + 1})`);
                    termExplanations.push(`Power Rule on $ ${joinSignedTerms([fmtTermTex(frac(a), powTex(v, n))])} $: $ ${joinSignedTerms([fmtTermTex(F, powTex(v, n + 1))])} $`);
                } else if (kind === 'negpoly') {
                    const a = rnz(-5, 5);
                    const k = rnd(2, 5); // x^(-k), k != 1
                    const newPow = -k + 1;
                    const F = frac(a, newPow);
                    const inTex = rnd(0, 1) === 0 ? `${v}^{-${k}}` : `\\frac{1}{${v}^{${k}}}`;
                    const inFmt = fmtTermTex(frac(a), inTex);
                    intTerms.push(inFmt);
                    antiTerms.push(fmtTermTex(F, `${v}^{${newPow}}`));
                    exprParts.push(`(${a}*${v}^(-${k}))`);
                    antiExprParts.push(`(${fracToExpr(F)}*${v}^(${newPow}))`);
                    termExplanations.push(`Rewrite $ ${joinSignedTerms([inFmt])} $ as $ ${a}${v}^{-${k}} $ and use Power Rule: $ ${joinSignedTerms([fmtTermTex(F, `${v}^{${newPow}}`)])} $`);
                } else if (kind === 'fracpoly') {
                    const a = rnz(-6, 6);
                    const pairs = [[1, 2], [3, 2], [5, 2], [1, 3], [2, 3]];
                    const [pNum, pDen] = pairs[rnd(0, pairs.length - 1)];
                    const newNum = pNum + pDen;
                    const F = fracMul(frac(a), frac(pDen, newNum));
                    const inTex = (pDen === 2 && pNum === 1)
                        ? `\\sqrt{${v}}`
                        : (pDen === 2 ? `\\sqrt{${v}^{${pNum}}}` : `${v}^{\\frac{${pNum}}{${pDen}}}`);
                    intTerms.push(fmtTermTex(frac(a), inTex));
                    antiTerms.push(fmtTermTex(F, powTex(v, newNum, pDen)));
                    exprParts.push(`(${a}*${v}^(${pNum}/${pDen}))`);
                    antiExprParts.push(`(${fracToExpr(F)}*${v}^(${newNum}/${pDen}))`);
                    termExplanations.push(`Rewrite $ ${joinSignedTerms([fmtTermTex(frac(a), inTex)])} $ as $ ${a}${v}^{${pNum}/${pDen}} $ and apply Power Rule: $ ${joinSignedTerms([fmtTermTex(F, powTex(v, newNum, pDen))])} $`);
                } else if (kind === 'negrad') {
                    // e.g. a / x^(7/10) (Q16) or a / sqrt(x)
                    const a = rnz(-5, 5);
                    const pairs = [[1, 2], [1, 3], [3, 4], [7, 10], [2, 5]];
                    const [pNum, pDen] = pairs[rnd(0, pairs.length - 1)];
                    const newNum = pDen - pNum; // > 0 since pNum < pDen
                    const F = fracMul(frac(a), frac(pDen, newNum));
                    const denTex = (pNum === 1 && pDen === 2) ? `\\sqrt{${v}}` : `${v}^{${pNum}/${pDen}}`;
                    intTerms.push(fmtTermTex(frac(a), `\\frac{1}{${denTex}}`));
                    antiTerms.push(fmtTermTex(F, powTex(v, newNum, pDen)));
                    exprParts.push(`(${a}*${v}^(-${pNum}/${pDen}))`);
                    antiExprParts.push(`(${fracToExpr(F)}*${v}^(${newNum}/${pDen}))`);
                    termExplanations.push(`Rewrite $ \\frac{${a}}{${denTex}} = ${a}${v}^{-${pNum}/${pDen}} $ and apply Power Rule: $ ${joinSignedTerms([fmtTermTex(F, powTex(v, newNum, pDen))])} $`);
                } else if (kind === 'sympow') {
                    // e.g. x^pi (Q39) or e/x
                    if (rnd(0, 1) === 0) {
                        intTerms.push(fmtTermTex(frac(1), `${v}^{\\pi}`));
                        antiTerms.push(fmtTermTex(frac(1), `\\frac{${v}^{\\pi + 1}}{\\pi + 1}`));
                        exprParts.push(`(${v}^pi)`);
                        antiExprParts.push(`(${v}^(pi + 1)/(pi + 1))`);
                        termExplanations.push(`Since $ \\pi $ is a constant, apply Power Rule to $ ${v}^{\\pi} $: $ \\frac{${v}^{\\pi + 1}}{\\pi + 1} $`);
                    } else {
                        const isNeg = rnd(0, 1) === 1;
                        intTerms.push(fmtTermTex(frac(isNeg ? -1 : 1), `\\frac{e}{${v}}`));
                        antiTerms.push(fmtTermTex(frac(isNeg ? -1 : 1), `e\\ln|${v}|`));
                        exprParts.push(`(${isNeg ? '-' : ''}e/${v})`);
                        antiExprParts.push(`(${isNeg ? '-' : ''}e*log(abs(${v})))`);
                        termExplanations.push(`Pull out constant $ e $: $ \\int \\frac{${isNeg ? '-' : ''}e}{${v}}\\,d${v} = ${isNeg ? '-' : ''}e\\ln|${v}| $`);
                    }
                } else if (kind === 'symcoeff') {
                    // e.g. e^3 * x^4 or sqrt(pi) * e^x (Q44)
                    if (rnd(0, 1) === 0) {
                        const p = rnd(2, 4), n = rnd(2, 4);
                        intTerms.push(fmtTermTex(frac(1), `e^{${p}}${v}^{${n}}`));
                        antiTerms.push(fmtTermTex(frac(1), `\\frac{e^{${p}}}{${n + 1}}${v}^{${n + 1}}`));
                        exprParts.push(`(e^${p}*${v}^${n})`);
                        antiExprParts.push(`(e^${p}/${n + 1}*${v}^${n + 1})`);
                        termExplanations.push(`$ e^{${p}} $ is a constant, so $ \\int e^{${p}}${v}^{${n}}\\,d${v} = \\frac{e^{${p}}}{${n + 1}}${v}^{${n + 1}} $`);
                    } else {
                        intTerms.push(fmtTermTex(frac(1), `\\sqrt{\\pi}e^{${v}}`));
                        antiTerms.push(fmtTermTex(frac(1), `\\sqrt{\\pi}e^{${v}}`));
                        exprParts.push(`(sqrt(pi)*e^${v})`);
                        antiExprParts.push(`(sqrt(pi)*e^${v})`);
                        termExplanations.push(`$ \\sqrt{\\pi} $ is a constant, so $ \\int \\sqrt{\\pi}e^{${v}}\\,d${v} = \\sqrt{\\pi}e^{${v}} $`);
                    }
                } else if (kind === 'invx') {
                    const a = rnz(-6, 6);
                    intTerms.push(fmtTermTex(frac(a), `\\frac{1}{${v}}`));
                    antiTerms.push(fmtTermTex(frac(a), `\\ln|${v}|`));
                    exprParts.push(`(${a}/${v})`);
                    antiExprParts.push(`(${a}*log(abs(${v})))`);
                    termExplanations.push(`$ \\int \\frac{${a}}{${v}}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(a), `\\ln|${v}|`)])} $`);
                } else if (kind === 'exp') {
                    const a = rnz(-5, 5);
                    intTerms.push(fmtTermTex(frac(a), `e^{${v}}`));
                    antiTerms.push(fmtTermTex(frac(a), `e^{${v}}`));
                    exprParts.push(`(${a}*e^${v})`);
                    antiExprParts.push(`(${a}*e^${v})`);
                    termExplanations.push(`$ \\int ${joinSignedTerms([fmtTermTex(frac(a), `e^{${v}}`)])}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(a), `e^{${v}}`)])} $`);
                } else if (kind === 'baseexp') {
                    const a = rnz(-4, 4);
                    const b = rnd(2, 5);
                    intTerms.push(fmtTermTex(frac(a), `${b}^{${v}}`));
                    antiTerms.push(fmtTermTex(frac(a), `\\frac{${b}^{${v}}}{\\ln(${b})}`));
                    exprParts.push(`(${a}*${b}^${v})`);
                    antiExprParts.push(`(${a}*${b}^${v}/log(${b}))`);
                    termExplanations.push(`$ \\int ${joinSignedTerms([fmtTermTex(frac(a), `${b}^{${v}}`)])}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(a), `\\frac{${b}^{${v}}}{\\ln(${b})}`)])} $`);
                } else if (kind === 'trig') {
                    const a = rnz(-5, 5);
                    const isSin = rnd(0, 1) === 1;
                    const inFn = isSin ? `\\sin(${v})` : `\\cos(${v})`;
                    const outFn = isSin ? `\\cos(${v})` : `\\sin(${v})`;
                    const outCoeff = isSin ? -a : a;
                    intTerms.push(fmtTermTex(frac(a), inFn));
                    antiTerms.push(fmtTermTex(frac(outCoeff), outFn));
                    exprParts.push(`(${a}*${isSin ? 'sin' : 'cos'}(${v}))`);
                    antiExprParts.push(`(${outCoeff}*${isSin ? 'cos' : 'sin'}(${v}))`);
                    termExplanations.push(`$ \\int ${joinSignedTerms([fmtTermTex(frac(a), inFn)])}\\,d${v} = ${joinSignedTerms([fmtTermTex(frac(outCoeff), outFn)])} $`);
                } else {
                    // Constant (integer or named constant like pi, cos(3), ln(2))
                    if (rnd(0, 1) === 0) {
                        const c = rnz(-9, 9);
                        intTerms.push(fmtTermTex(frac(c), ''));
                        antiTerms.push(fmtTermTex(frac(c), v));
                        exprParts.push(`(${c})`);
                        antiExprParts.push(`(${c}*${v})`);
                        termExplanations.push(`Constant rule: $ \\int ${c}\\,d${v} = ${c}${v} $`);
                    } else {
                        const c = getNamedConstant();
                        intTerms.push(fmtTermTex(frac(1), c.tex));
                        antiTerms.push(fmtTermTex(frac(1), `${c.tex}\\,${v}`));
                        exprParts.push(`(${c.expr})`);
                        antiExprParts.push(`(${c.expr}*${v})`);
                        termExplanations.push(`$ ${c.tex} $ is a constant, so $ \\int ${c.tex}\\,d${v} = ${c.tex}\\,${v} $`);
                    }
                }
            }

            const expr = exprParts.join(' + ');
            const tex = joinSignedTerms(intTerms);
            const antiExpr = antiExprParts.join(' + ');
            const antiTex = joinSignedTerms(antiTerms) + ' + C';
            const steps = [
                ...(numTerms > 1 ? [`Integrate term by term:`] : []),
                ...termExplanations,
                `Don't forget the constant of integration $ + C $`,
                `Final Answer: $ ${antiTex} $`
            ];
            return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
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
                ? ['linear_pow', 'linear_trig', 'linear_exp', 'linear_log', 'sym_linear_trig']
                : (diff === 'medium'
                    ? ['poly_pow', 'poly_exp', 'poly_log', 'linear_rad', 'linear_negpow', 'poly_rad_den', 'exp_pow', 'exp_log', 'log_shift_den']
                    : (diff === 'hard'
                        ? ['trig_pow', 'log_pow', 'rad_trig', 'trig_shift_den', 'log_trig', 'sum_two_usub', 'backsub_rad']
                        : ['double_usub_exp_trig', 'backsub_rad', 'trig_shift_den', 'rad_trig', 'log_trig', 'sum_two_usub']));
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
                const expr = `(${outC.e}*${fnName}(${inC.e}*${v}))`;
                const tex = `${outC.t}\\${fnName}(${inC.t}${v})`;
                const antiExpr = `(${sign}(${outC.e}/${inC.e})*${outFn}(${inC.e}*${v}))`;
                const antiTex = `${sign}\\frac{${outC.t}}{${inC.t}}\\${outFn}(${inC.t}${v}) + C`;
                const steps = [
                    `Treat $ ${outC.t} $ and $ ${inC.t} $ as constants. Let $ u = ${inC.t}${v} $, so $ du = ${inC.t}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{du}{${inC.t}} $. Substitute: $ \\int ${outC.t}\\${fnName}(u) \\cdot \\frac{du}{${inC.t}} $`,
                    `Simplify and integrate: $ \\frac{${outC.t}}{${inC.t}}\\int \\${fnName}(u)\\,du = ${sign}\\frac{${outC.t}}{${inC.t}}\\${outFn}(u) + C $`,
                    `Substitute back $ u = ${inC.t}${v} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false };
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
                ? ['x_exp', 'ln_x', 'xk_lnx']
                : (diff === 'medium'
                    ? ['x_exp', 'x_trig', 'xk_lnx', 'ln_over_xk', 'x_over_ekx']
                    : (diff === 'hard'
                        ? ['x_trig_frac', 'x2_over_ekx', 'ln_over_xk', 'x2_exp', 'x2_trig']
                        : ['x2_exp', 'x2_trig', 'x2_over_ekx', 'x_trig_frac']));
            const pat = patterns[rnd(0, patterns.length - 1)];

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
                // e.g. int x^2 / e^x dx (Q49)
                const k = diff === 'hard' ? 1 : rnd(1, 2);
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
                const a = rnz(-3, 3), k = diff === 'hard' ? 1 : rnd(1, 3);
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
            const a = rnz(-3, 3), k = rnd(1, 2);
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
                const steps = [
                    `Find an antiderivative: $ F(${v}) = ${antiTex} $`,
                    `Evaluate $ F(${hi}) - F(${lo}) $`,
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
                const steps = [
                    `Find an antiderivative: $ F(${v}) = ${antiTex} $`,
                    `Evaluate $ F\\left(${b.hi}\\right) - F(${b.lo}) $`,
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
                    `Evaluate $ \\int_{${uLo}}^{${uHi}} ${m}u^{${n}}\\,du = \\left[${m / (n + 1)}u^{${n + 1}}\\right]_{${uLo}}^{${uHi}} $`,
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
                    `Evaluate $ \\int_{0}^{1} ${aPrefix}e^{u}\\,du = ${aPrefix}e^{1} - ${a}e^{0} $`,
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
                    `Evaluate $ \\int_{0}^{1} ${a}u^{${n}}\\,du = \\left[${val}u^{${n + 1}}\\right]_{0}^{1} $`,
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
                    `Evaluate from $ 0 $ to $ 1 $: $ (${aPre}e - ${aPre}e) - (0 - ${a}) $`,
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
                    `Evaluate from $ 1 $ to $ e $: $ (${aPre}e - ${aPre}e) - (0 - ${a}) $`,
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
                    `Evaluate: $ 0 - (-${a}) = ${a} $`,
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
                    `Evaluate: $ ${aPre}(0 - \\pi(-1)) - 0 = ${ansTex} $`,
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
                `Use Integration by Parts: $ \\left[${val}(w - 1)e^{w}\\right]_{0}^{1} = 0 - (-${val}) $.`,
                `Final Answer: $ ${val} $`
            ];
            return { expr: `def_both_esqrt`, tex, antiExpr: `${val}`, antiTex: `${val}`, steps, isDefinite: true };
        }
    },

    combined: {
        generate: (v, diff) => {
            // Combined Techniques: IBP + U-Substitution (nested or side-by-side sums like Q37, Q38, Q45)
            let patterns;
            if (diff === 'easy') {
                patterns = ['sum_ibp_usub_exp', 'ln_linear'];
            } else if (diff === 'medium') {
                patterns = ['sum_ibp_usub_ln', 'sum_ibp_usub_exp2', 'sum_ibp_usub_exp', 'x3_ex2', 'x3_trigx2'];
            } else if (diff === 'hard') {
                patterns = ['e_sqrtx', 'trig_sqrtx', 'x_ln_x2b', 'x_trig_linear', 'sum_ibp_usub_ln', 'sum_ibp_usub_exp2'];
            } else {
                patterns = ['x5_trigx2', 'x5_ex2', 'x2_exp_linear', 'e_sqrtx'];
            }
            const pat = patterns[rnd(0, patterns.length - 1)];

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
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
            }

            if (pat === 'ln_linear') {
                const k = rnd(2, 4), b = rnz(-5, 5), m = rnz(-3, 3);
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
                    `Apply Integration by Parts: $ ${2 * a}(w - 1)e^{w} + C $.`,
                    `Substitute back $ w = \\sqrt{${v}} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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
                    `Apply Integration by Parts and substitute back $ w = \\sqrt{${v}} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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
                    `Let $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}^{5} e^{w} \\cdot \\frac{dw}{2${v}} = \\int ${m}${v}^{4} e^{w}\\,dw = \\int ${m}w^{2} e^{w}\\,dw $ (since $ ${v}^{4} = w^{2} $).`,
                    `Apply Integration by Parts twice: $ ${m}(w^{2} - 2w + 2)e^{w} + C $.`,
                    `Substitute back $ w = ${v}^{2} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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
                    `Let $ w = ${wTex} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}\\ln(w) \\cdot \\frac{dw}{2${v}} = \\int ${m}\\ln(w)\\,dw $.`,
                    `Apply Integration by Parts: $ ${m}w\\ln(w) - ${m}w + C $.`,
                    `Substitute back $ w = ${wTex} $`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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
                const steps = [
                    `Use Integration by Parts with $ u = ${a === 1 ? v : `${a}${v}`} $ and $ dv = \\${isSin ? 'sin' : 'cos'}(${wTex})\\,d${v} $ (using U-Substitution for $ v $).`,
                    `Apply $ uv - \\int v\\,du $ and use U-Substitution once more for the remaining integral.`,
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
                    `Let $ w = ${v}^{2} $, so $ dw = 2${v}\\,d${v} $.`,
                    `Solve for $ d${v} $: $ d${v} = \\frac{dw}{2${v}} $. Substitute: $ \\int ${2 * m}${v}^{5}\\${isSin ? 'sin' : 'cos'}(w) \\cdot \\frac{dw}{2${v}} = \\int ${m}w^{2}\\${isSin ? 'sin' : 'cos'}(w)\\,dw $ (since $ ${v}^{4} = w^{2} $).`,
                    `Apply Integration by Parts twice and substitute back $ w = ${v}^{2} $.`,
                    `Final Answer: $ ${antiTex} $`
                ];
                return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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
            const steps = [
                `Apply Integration by Parts twice with $ u = ${a === 1 ? '' : a}${v}^{2} $ and $ dv = e^{${wTex}}\\,d${v} $ (using U-Substitution $ w = ${wTex} $ for each $ dv $ step).`,
                `Final Answer: $ ${antiTex} $`
            ];
            return { expr, tex, antiExpr, antiTex, steps, isDefinite: false, rules: ['combined'] };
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

function createDistractorFromError(tex, variant = 0) {
    if (!tex) return null;
    let dist = tex;
    if (variant === 0) {
        if (dist.includes(' + ')) dist = dist.replace(' + ', ' - ');
        else if (dist.includes(' - ')) dist = dist.replace(' - ', ' + ');
        else dist = dist.startsWith('-') ? dist.substring(1).trim() : '-' + dist;
    } else if (variant === 1) {
        if (dist.includes('\\sin') && !dist.includes('\\cos')) dist = dist.replace(/\\sin/g, '\\cos');
        else if (dist.includes('\\cos') && !dist.includes('\\sin')) dist = dist.replace(/\\cos/g, '\\sin');
        else if (/\^\{?([2-9])\}?/.test(dist)) dist = dist.replace(/\^\{?([2-9])\}?/, (m, p) => `^{${parseInt(p, 10) + 1}}`);
        else dist = dist.startsWith('-') ? dist.substring(1).trim() : '-' + dist;
    } else {
        if (/\b([2-9])\b/.test(dist)) dist = dist.replace(/\b([2-9])\b/, (m) => String(parseInt(m, 10) + 1));
        else dist = `2\\left(${dist}\\right)`;
    }
    return dist !== tex ? dist : null;
}

function generateDistractors(rule, varName, difficulty, correctTex, count = 4) {
    const list = new Set();
    for (let v = 0; v < 3; v++) {
        const d = createDistractorFromError(correctTex, v);
        if (d && d !== correctTex) list.add(d);
    }
    let retries = 15;
    while (list.size < count && retries-- > 0) {
        try {
            const sib = generators[rule].generate(varName, difficulty);
            const sibTex = getCorrectTex(sib.steps, sib.antiTex);
            if (sibTex && sibTex !== correctTex) list.add(sibTex);
        } catch (e) {}
    }
    let mult = 2;
    while (list.size < count) {
        const fb = `${mult}(${correctTex})`;
        if (fb !== correctTex) list.add(fb);
        mult++;
    }
    return Array.from(list).slice(0, count);
}

function generateQuizOptions(rule, varName, difficulty, correctTex) {
    const isNoneCorrect = (rnd(0, 3) === 0);
    const distractors = generateDistractors(rule, varName, difficulty, correctTex, 4);
    let options = [];
    let correctOptionId = 'E';

    if (isNoneCorrect) {
        options = [
            { id: 'A', text: distractors[0], isNone: false },
            { id: 'B', text: distractors[1], isNone: false },
            { id: 'C', text: distractors[2], isNone: false },
            { id: 'D', text: distractors[3], isNone: false },
            { id: 'E', text: 'None of the above', isNone: true }
        ];
    } else {
        const letters = ['A', 'B', 'C', 'D'];
        const correctIdx = rnd(0, 3);
        correctOptionId = letters[correctIdx];
        let dIdx = 0;
        for (let i = 0; i < 4; i++) {
            options.push({
                id: letters[i],
                text: i === correctIdx ? correctTex : distractors[dIdx++],
                isNone: false
            });
        }
        options.push({ id: 'E', text: 'None of the above', isNone: true });
    }
    return { options, correctOptionId, isNoneCorrect, correctTex };
}

function generateProblem(retries = 5) {
    if (retries <= 0) return null;
    const activeRules = Object.keys(state.rules).filter(r => state.rules[r]);
    if (activeRules.length === 0) return null;

    const rule = activeRules[rnd(0, activeRules.length - 1)];
    const v = getVar();

    let gen;
    try {
        gen = generators[rule].generate(v, state.difficulty);
    } catch (e) {
        console.error('Generator error', e);
        return generateProblem(retries - 1);
    }

    const displayTex = state.mode === 'ruleIdentification'
        ? (gen.isDefinite
            ? `\\text{Which technique fits } ${gen.tex}\\text{?}`
            : `\\text{Which technique fits } \\int ${gen.tex}\\,d${v}\\text{?}`)
        : (gen.isDefinite
            ? gen.tex
            : `\\int \\left(${gen.tex}\\right)\\,d${v}`);

    const correctTex = getCorrectTex(gen.steps, gen.antiTex);
    const prob = {
        expr: gen.expr,
        tex: displayTex,
        steps: gen.steps,
        correctExpr: gen.antiExpr,
        correctTex,
        varName: v,
        rule,
        rules: gen.rules || [rule],
        isDefinite: !!gen.isDefinite
    };
    prob.quizData = generateQuizOptions(rule, v, state.difficulty, correctTex);
    return prob;
}

// Answer Normalization & Equivalence Checking
function normalizeIntegralInput(s) {
    if (!s) return '';
    let str = s.trim();
    // Strip trailing "+ C" or "+ c"
    str = str.replace(/\s*\+\s*[cC]\s*$/, '');
    str = str.toLowerCase();
    // Convert ln|...| -> log(abs(...)) and ln(...) -> log(...)
    str = str.replace(/ln\s*\|([^|]+)\|/g, 'log(abs($1))');
    str = str.replace(/\bln\b/g, 'log');
    // Implicit multiplication
    str = str.replace(/(\d)([a-z(])/g, '$1*$2');
    str = str.replace(/\)(\w|\()/g, ')*$1');
    str = str.replace(/\b([xtu])(?=[a-z(])/g, '$1*');
    str = str.replace(/e\^([a-z0-9]+)/gi, 'e^($1)');
    return str;
}

function checkIntegralAnswer(userRaw, prob) {
    const userNorm = normalizeIntegralInput(userRaw);
    if (!userNorm) return { isCorrect: false, error: 'parse_error' };

    let userCode, correctCode;
    try {
        userCode = math.compile(userNorm);
        correctCode = math.compile(prob.correctExpr);
    } catch (e) {
        return { isCorrect: false, error: 'parse_error' };
    }

    if (prob.isDefinite) {
        try {
            const uVal = userCode.evaluate({});
            const cVal = correctCode.evaluate({});
            if (typeof uVal !== 'number' || isNaN(uVal) || !isFinite(uVal)) return { isCorrect: false };
            const tol = 1e-5 * Math.max(1, abs(cVal));
            return { isCorrect: abs(uVal - cVal) <= tol };
        } catch (e) {
            return { isCorrect: false, error: 'parse_error' };
        }
    }

    // For indefinite integrals, F_user(x) - F_correct(x) must be constant across test points!
    const testPoints = [0.4, 0.9, 1.4, 2.1, 2.8, 3.5];
    const diffs = [];
    for (const pt of testPoints) {
        const scope = { [prob.varName]: pt };
        try {
            const uVal = userCode.evaluate(scope);
            const cVal = correctCode.evaluate(scope);
            if (typeof cVal !== 'number' || isNaN(cVal) || !isFinite(cVal)) continue;
            if (typeof uVal !== 'number' || isNaN(uVal) || !isFinite(uVal)) return { isCorrect: false };
            diffs.push(uVal - cVal);
        } catch (e) {
            continue;
        }
    }
    if (diffs.length < 3) return { isCorrect: false, error: 'eval_error' };
    const baseDiff = diffs[0];
    for (let i = 1; i < diffs.length; i++) {
        if (abs(diffs[i] - baseDiff) > 1e-4 * Math.max(1, abs(baseDiff))) {
            return { isCorrect: false };
        }
    }
    return { isCorrect: true };
}

// Rendering
function render() {
    const existingInput = document.getElementById('answer-input');
    if (existingInput && !state.waitingForNext && !state.focusPending) {
        state.currentInput = existingInput.value;
    }

    const xpNeeded = getXpForLevel(state.level);
    const xpPercent = Math.min(100, Math.floor((state.xp / xpNeeded) * 100));

    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="header fade-in" style="margin-top: 1rem;">
            <h1>Integral Practice</h1>
            <p>Master your calculus skills</p>
        </div>

        <div class="score-board fade-in">
            <div>Score: <span class="stats-value">${state.score}</span></div>
            <div>Streak: <span class="stats-value">${state.streak}</span></div>
            ${state.timerActive ? `<div>Time: <span class="stats-value" id="timer-display" style="color: ${state.timeLeft <= 10 ? '#ef4444' : ''}">${Math.floor(state.timeLeft / 60)}:${(state.timeLeft % 60).toString().padStart(2, '0')}</span></div>` : ''}
        </div>

        <div class="stats-board fade-in" style="display: flex; justify-content: center; gap: 2rem; margin-bottom: 1.5rem; color: #94a3b8; font-size: 0.9rem;">
            <div>High Score: <span style="color: #cbd5e1">${state.highScore}</span></div>
            ${state.mode === 'timeAttack' ? `<div>Time Attack Max: <span style="color: #cbd5e1">${state.taHighScore}</span></div>` : ''}
            <div>Max Streak: <span style="color: #cbd5e1">${state.maxStreak}</span></div>
        </div>

        ${state.mode === 'career' ? `
        <div class="xp-bar-container">
            <div class="xp-bar-fill" style="width: ${xpPercent}%"></div>
            <div class="xp-bar-text">Level ${state.level} - ${state.xp}/${xpNeeded} XP</div>
        </div>
        ` : ''}

        ${state.gameOver ? `
        <div class="glass-card fade-in" style="text-align: center;">
            <h2 style="color: #ef4444; font-size: 2.5rem; margin-bottom: 1rem;">${state.timeUp ? "TIME'S UP!" : "GAME OVER"}</h2>
            <p style="font-size: 1.2rem; margin-bottom: 0.5rem;">Final Score: <strong>${state.score}</strong></p>
            <p style="font-size: 1.2rem; margin-bottom: 2rem;">Max Streak: <strong>${state.maxStreak}</strong></p>
            <button class="btn" onclick="restartGame()">Play Again</button>
        </div>
        ` : `
        <div class="glass-card fade-in">
            <div class="practice-area">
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
                <div class="input-group" style="display: flex; gap: 1rem; justify-content: center; flex-wrap: wrap;">
                    ${Object.keys(RULE_LABELS).map(r => `
                    <button class="btn ${state.selectedRule === r ? 'selected' : ''}" onclick="selectRule('${r}')" style="background: ${state.selectedRule === r ? '#2563eb' : '#1e293b'}; border: 2px solid ${state.selectedRule === r ? '#3b82f6' : '#334155'};" ${state.waitingForNext ? 'disabled' : ''}>${RULE_LABELS[r]}</button>
                    `).join('')}
                </div>
                ` : state.mode === 'quiz' ? `
                ${state.waitingForNext ? `
                <div class="submitted-answer-preview">
                    <span class="preview-label">Your Submitted Answer:</span>
                    <code class="preview-text">${escapeHtml(state.currentInput)}</code>
                </div>
                ` : ''}
                <div class="quiz-options-container">
                    ${state.problem && state.problem.quizData ? state.problem.quizData.options.map(opt => {
                        const isSelected = state.selectedQuizOption === opt.id;
                        const isCorrect = state.waitingForNext && opt.id === state.problem.quizData.correctOptionId;
                        const isWrongSelected = state.waitingForNext && isSelected && !isCorrect;
                        const statusClass = isCorrect ? 'correct-opt' : (isWrongSelected ? 'wrong-opt' : (isSelected ? 'selected-opt' : ''));
                        return `
                        <button type="button"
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
                ` : `
                <div class="input-group">
                    ${state.waitingForNext ? `
                    <div class="submitted-answer-preview">
                        <span class="preview-label">Your Submitted Answer:</span>
                        <code class="preview-text">${escapeHtml(state.currentInput)}</code>
                    </div>
                    ` : ''}
                    <input type="text"
                           id="answer-input"
                           placeholder="${state.problem && state.problem.isDefinite ? 'Type exact value (e.g. 12, e - 1)' : 'Type antiderivative (e.g. 2*x^3 + ln|x| + C)'}"
                           autocomplete="off"
                           autocapitalize="off"
                           autocorrect="off"
                           spellcheck="false"
                           value="${escapeHtml(state.currentInput || '')}"
                           ${state.waitingForNext ? 'readonly tabindex="-1"' : ''}
                           class="${state.waitingForNext ? 'input-success' : (state.feedbackClass === 'incorrect' ? 'input-error' : '')}"
                           onkeydown="if(event.key==='Enter') handleSubmit()" />
                </div>
                `}

                <div class="actions">
                    ${!state.waitingForNext ? `
                    <button class="btn" id="submit-btn" onclick="handleSubmit()">Check Answer</button>
                    ${state.mode === 'practice' || state.mode === 'career' || state.mode === 'quiz' ? `
                    <button class="btn" id="skip-btn" style="background: #64748b; margin-left: 0.5rem;" onclick="nextProblem()">Skip Problem</button>
                    <button class="btn" id="hint-btn" style="background: #eab308; margin-left: 0.5rem;" onclick="showNextStep()">Hint</button>
                    <button class="btn" id="solution-btn" style="background: #ef4444; margin-left: 0.5rem;" onclick="showAllSteps()">Show Solution</button>
                    ` : `
                    <button class="btn" id="skip-btn" style="background: #64748b; margin-left: 0.5rem;" onclick="nextProblem()">Skip Problem</button>
                    `}
                    ` : ''}
                    <button class="btn btn-next" id="next-btn" style="display: ${state.waitingForNext ? 'inline-flex' : 'none'}; margin-left: 0.5rem;" onclick="nextProblem()">
                        Next Problem → <span class="key-hint">[Enter]</span>
                    </button>
                </div>

                <div id="feedback-msg" class="feedback ${state.feedbackClass}" aria-live="polite" role="status">${state.feedbackText}</div>

                <div id="steps-container" class="steps-container" style="display: ${state.stepsRevealed > 0 ? 'block' : 'none'};">
                    <h3 style="margin-bottom: 1rem; color: #cbd5e1; text-align: left;">Step-by-Step Guidance:</h3>
                    <ul class="steps-list" style="text-align: left; list-style-position: inside; color: #f8fafc;">
                        ${state.problem ? state.problem.steps.slice(0, state.stepsRevealed).map(step => {
                            const htmlStep = step.replace(/\$(.*?)\$/g, (_, math) => {
                                return katex.renderToString(math.trim(), { throwOnError: false });
                            });
                            return `<li class="step-item fade-in" style="margin-bottom: 0.8rem; line-height: 1.5;">${htmlStep}</li>`;
                        }).join('') : ''}
                    </ul>
                </div>
            </div>
        </div>
        `}

        <div class="glass-card fade-in">
            <div class="options-panel">
                <div class="options-section">
                    <h3>Game Mode</h3>
                    <div class="radio-group">
                        <label>
                            <input type="radio" name="mode" value="practice" ${state.mode === 'practice' ? 'checked' : ''} onchange="setMode('practice')">
                            Practice (Free Play, Unlocked)
                        </label>
                        <label>
                            <input type="radio" name="mode" value="quiz" ${state.mode === 'quiz' ? 'checked' : ''} onchange="setMode('quiz')">
                            Quiz (Multiple Choice)
                        </label>
                        <label>
                            <input type="radio" name="mode" value="career" ${state.mode === 'career' ? 'checked' : ''} onchange="setMode('career')">
                            Career (Level Up to Unlock)
                        </label>
                        <label>
                            <input type="radio" name="mode" value="timeAttack" ${state.mode === 'timeAttack' ? 'checked' : ''} onchange="setMode('timeAttack')">
                            Time Attack (Race the Clock)
                        </label>
                        <label>
                            <input type="radio" name="mode" value="ruleIdentification" ${state.mode === 'ruleIdentification' ? 'checked' : ''} onchange="setMode('ruleIdentification')">
                            Technique Identification
                        </label>
                    </div>
                </div>
                <div class="options-section">
                    <h3>Techniques</h3>
                    <div class="checkbox-group">
                        ${Object.keys(state.rules).map(rule => {
                            const reqLvl = RULE_REQS[rule] || 1;
                            const isLocked = state.mode === 'career' && state.level < reqLvl;
                            return `
                            <label class="${isLocked ? 'locked' : ''}">
                                <input type="checkbox" id="rule-${rule}" ${state.rules[rule] && !isLocked ? 'checked' : ''} ${isLocked ? 'disabled' : ''} onchange="toggleRule('${rule}')">
                                ${RULE_LABELS[rule]} ${isLocked ? `(Lvl ${reqLvl})` : ''}
                            </label>`;
                        }).join('')}
                    </div>
                </div>
                ${state.mode === 'practice' ? `
                <div class="options-section">
                    <h3>Practice Timer</h3>
                    <div style="display: flex; gap: 0.5rem; align-items: center; margin-bottom: 1rem;">
                        <input type="number" id="timer-input" min="5" max="300" placeholder="Secs" value="${state.practiceTimeLimit || ''}" style="width: 70px; padding: 0.5rem; border-radius: 4px; background: rgba(15, 23, 42, 0.8); color: white; border: 1px solid var(--border-color);">
                        <button class="btn" onclick="startTimer()" style="padding: 0.5rem 1rem; font-size: 0.9rem;">Start</button>
                        ${state.timerActive ? `<button class="btn" onclick="stopTimer()" style="padding: 0.5rem 1rem; font-size: 0.9rem; background: #ef4444;">Stop</button>` : ''}
                    </div>
                </div>
                ` : ''}
                <div class="options-section">
                    <h3>Difficulty</h3>
                    <div class="radio-group">
                        ${['easy', 'medium', 'hard', 'very hard'].map(diff => {
                            const reqLvl = diff === 'medium' ? 3 : (diff === 'hard' ? 5 : (diff === 'very hard' ? 8 : 1));
                            const isLocked = state.mode === 'career' && state.level < reqLvl;
                            return `
                            <label class="${isLocked ? 'locked' : ''}">
                                <input type="radio" name="difficulty" value="${diff}" ${state.difficulty === diff ? 'checked' : ''} ${isLocked ? 'disabled' : ''} onchange="setDifficulty('${diff}')">
                                ${diff.charAt(0).toUpperCase() + diff.slice(1)} ${isLocked ? `(Lvl ${reqLvl})` : ''}
                            </label>`;
                        }).join('')}
                    </div>
                </div>
            </div>
        </div>
    `;

    if (state.problem && !state.gameOver) {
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

    state.focusPending = false;
    if (!state.waitingForNext && !state.gameOver && state.mode !== 'ruleIdentification' && state.mode !== 'quiz') {
        const input = document.getElementById('answer-input');
        if (input) input.focus();
    }
}

function clearTimerInterval() {
    if (timerIntervalId) {
        clearInterval(timerIntervalId);
        timerIntervalId = null;
    }
    state.timerActive = false;
}
window.stopTimer = function() {
    clearTimerInterval();
    render();
};
window.startTimer = function() {
    const inp = document.getElementById('timer-input');
    const secs = parseInt(inp ? inp.value : '', 10);
    if (isNaN(secs) || secs < 5) return alert('Enter at least 5 seconds.');
    clearTimerInterval();
    state.practiceTimeLimit = secs;
    state.timeLeft = secs;
    state.timerActive = true;
    timerIntervalId = setInterval(() => {
        if (!state.timerActive) return;
        state.timeLeft--;
        const td = document.getElementById('timer-display');
        if (state.timeLeft <= 0) {
            clearTimerInterval();
            state.feedbackText = "Time's up for this timer!";
            state.feedbackClass = 'incorrect';
            render();
        } else if (td) {
            td.textContent = `${Math.floor(state.timeLeft / 60)}:${(state.timeLeft % 60).toString().padStart(2, '0')}`;
            if (state.timeLeft <= 10) td.style.color = '#ef4444';
        }
    }, 1000);
    render();
};

window.nextProblem = function() {
    state.waitingForNext = false;
    state.focusPending = true;
    state.feedbackText = '';
    state.feedbackClass = '';
    state.stepsRevealed = 0;
    state.selectedRule = null;
    state.selectedQuizOption = null;
    state.currentInput = '';
    state.problem = generateProblem();
    render();
};

window.showNextStep = function() {
    if (!state.problem || state.stepsRevealed >= state.problem.steps.length) return;
    state.stepsRevealed++;
    render();
};

window.showAllSteps = function() {
    if (!state.problem) return;
    state.stepsRevealed = state.problem.steps.length;
    state.streak = 0;
    render();
};

window.toggleRule = function(rule) {
    if (state.mode === 'career' && state.level < (RULE_REQS[rule] || 1)) return;
    state.rules[rule] = !state.rules[rule];
    if (!Object.values(state.rules).some(v => v)) {
        state.rules[rule] = true;
        alert('At least one technique must be selected!');
        render();
        return;
    }
    if (state.problem && !state.rules[state.problem.rule]) nextProblem();
    else render();
};

window.selectRule = function(rule) {
    if (state.gameOver || state.waitingForNext) return;
    state.selectedRule = rule;
    render();
};

window.selectQuizOption = function(optId) {
    if (state.gameOver || state.waitingForNext) return;
    state.selectedQuizOption = optId;
    render();
};

window.setDifficulty = function(diff) {
    state.difficulty = diff;
    nextProblem();
};

window.setMode = function(mode) {
    state.mode = mode;
    if (mode === 'career') {
        for (const r in RULE_REQS) {
            if (state.level < RULE_REQS[r]) state.rules[r] = false;
        }
        if (!Object.values(state.rules).some(v => v)) state.rules.basic = true;
    }
    clearTimerInterval();
    restartGame();
};

function timeAttackTick() {
    if (!state.timerActive || state.mode !== 'timeAttack') return;
    state.timeLeft--;
    if (state.timeLeft <= 0) {
        clearTimerInterval();
        state.gameOver = true;
        state.timeUp = true;
        render();
    } else {
        const td = document.getElementById('timer-display');
        if (td) {
            td.textContent = `${Math.floor(state.timeLeft / 60)}:${(state.timeLeft % 60).toString().padStart(2, '0')}`;
            if (state.timeLeft <= 10) td.style.color = '#ef4444';
        }
    }
}

window.restartGame = function() {
    state.score = 0;
    state.streak = 0;
    state.gameOver = false;
    state.timeUp = false;
    clearTimerInterval();
    if (state.mode === 'timeAttack') {
        state.timeLeft = 60;
        state.timerActive = true;
        timerIntervalId = setInterval(timeAttackTick, 1000);
    }
    nextProblem();
};

window.handleSubmit = function() {
    if (state.waitingForNext || state.gameOver || !state.problem) return;

    let isCorrect = false;
    let rawInput = '';

    if (state.mode === 'ruleIdentification') {
        if (!state.selectedRule) return;
        rawInput = RULE_LABELS[state.selectedRule];
        state.currentInput = rawInput;
        isCorrect = (state.problem.rules || [state.problem.rule]).includes(state.selectedRule);
    } else if (state.mode === 'quiz') {
        if (!state.selectedQuizOption) {
            state.feedbackText = 'Please select an option (A, B, C, D, or E) first.';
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
        const res = checkIntegralAnswer(rawInput, state.problem);
        if (res.error === 'parse_error') {
            state.feedbackText = 'Could not parse your expression. Check parentheses and syntax.';
            state.feedbackClass = 'incorrect';
            render();
            return;
        }
        isCorrect = res.isCorrect;
    }

    if (isCorrect) {
        state.score++;
        state.streak++;
        let xpGain = state.difficulty === 'easy' ? 10 : (state.difficulty === 'medium' ? 20 : (state.difficulty === 'hard' ? 30 : 50));
        state.xp += xpGain;
        while (state.xp >= getXpForLevel(state.level)) {
            state.xp -= getXpForLevel(state.level);
            state.level++;
        }
        saveStats();
        state.feedbackText = `Correct! (+${xpGain} XP)`;
        state.feedbackClass = 'correct';
        state.waitingForNext = true;
        state.stepsRevealed = state.problem.steps.length;
        state.lastSubmitTime = Date.now();
    } else {
        state.streak = 0;
        state.feedbackText = `<span class="wrong-answer-echo">"${escapeHtml(rawInput)}"</span> is incorrect. Try again!`;
        state.feedbackClass = 'incorrect';
    }
    render();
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
            <label style="display: inline-flex; gap: 0.4rem; align-items: center; margin-bottom: 1rem; cursor: pointer;">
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
            if (e.key === '1') { window.selectRule('basic'); return; }
            if (e.key === '2') { window.selectRule('usub'); return; }
            if (e.key === '3') { window.selectRule('parts'); return; }
            if (e.key === '4') { window.selectRule('definite'); return; }
            if (e.key === '5') { window.selectRule('combined'); return; }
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
    nextProblem();
});
