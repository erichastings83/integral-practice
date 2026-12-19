# Changelog — Integral Practice App

## Version 1.1 (2026-12-19)

### 1. Mathematical Answer Validation
- **Definite integrals reject `+ C` and leftover variables**: Entering `8 + C`, `8 - c`, or `8x` on a definite integral now returns a clear explanation instead of silently stripping `+ C` and accepting it.
- **Non-constant `C` rejected**: Indefinite answers such as `x^2 + C*x` or `C*sin(x)` are rejected with a targeted explanation that `C` must be an added constant.
- **Variable-of-integration validation**: Typing `x` when the integral is in terms of `t` (or vice versa) now reports the exact variable mismatch instead of a generic incorrect message.
- **Error classification**: Distinguishes syntax/parse errors, definite `+ C`, non-constant `C`, unexpected variables, evaluation/domain errors, and mathematical mismatches.
- **Preview parity**: Live math preview now passes `isDefinite` to `normalizeIntegralInput()` so `8 + C` previews as `8 + C` on definite integrals, matching how the grading engine interprets it.
- **Logarithmic domains**: Continues accepting `ln(x)` with a gentle textbook-form tip (`ln|x|`) while evaluating safely across 8 test points `[0.4, 1.2, 1.7, 2.3, 2.9, 3.6, 4.3, 5.1]`.

### 2. Automated Mathematical & Regression Testing
- Added seedable PRNG (`setSeed(seed)`) using Mulberry32 for reproducible problem generation.
- Expanded `test.html` with Version 1.1 unit and regression tests covering definite `+ C` rejection, `C*x` rejection, variable validation, numerical tolerance, equivalent forms, trig/radical/log-domain inputs, seeded PRNG reproducibility, settings persistence and corrupted `localStorage` resilience, unfinished-draft preservation, duplicate-submission prevention, first-attempt tracking, targeted error diagnosis, and Technique ID labels/feedback, alongside the 20,000-problem generator stress test.

### 3. State Management & Persistence
- **Settings persistence**: Persists selected game mode, difficulty, and per-mode topic selections in `int_settings_v1` with graceful fallback on corrupted or outdated saved data.
- **Unfinished-answer protection**: Changing difficulty or unchecking the active problem's topic while an answer is typed now saves the change for the next problem and shows a non-blocking notice instead of silently discarding the draft.
- **Duplicate-submission guard**: Added `state.scoredCurrentProblem` alongside `state.waitingForNext` to prevent double-scoring on rapid clicks or Enter presses.
- **Preserved legacy keys**: Kept `int_highScore`, `int_taHighScore`, `int_maxStreak`, `int_xp`, and `int_level` unchanged while adding per-mode high scores (`int_quizHighScore`, `int_careerHighScore`, `int_tidHighScore`).

### 4. Scoring & Targeted Feedback
- **First-attempt tracking**: Tracks `firstAttemptCorrect` vs `totalSolved` and labels each correct submission as `(First attempt)`, `(After retry)`, `(With hints)`, or `(After viewing solution — no point or XP awarded)`.
- **Targeted error diagnosis**: Reliably detects exact sign flips (`F_user + F_correct = const`) and constant-factor errors (`d/dx(F_user) / integrand = k ≠ ±1`) while preserving the `d/dx(yours)` vs `Target integrand` comparison and avoiding speculative guesses.

### 5. User Interface & Accessibility
- Designated the app **v1.1** in the header.
- Updated Technique ID options to **U-Substitution**, **Integration by Parts**, **Combination of Techniques**, and **Basic Integration Rules**, and clarified that the prompt asks for the *most appropriate or efficient* technique.
- Made answer-input placeholder examples use the current problem's variable (`x`, `t`, or `u`).
- Added brief mode descriptions, a Practice Timer subtitle clarifying its distinction from Timed Mode, accessible `<label class="sr-only">` / `aria-label` attributes on answer and timer inputs, and `✓` / `✗` symbols on feedback messages.

### 6. Worked Solutions
- Expanded worked solutions for hard/very-hard combined-technique problems (`e_sqrtx`, `trig_sqrtx`, `x5_ex2`, `x_ln_x2b`, `x_trig_linear`, `x5_trigx2`, `x2_exp_linear`) to explicitly show `u`, `dv`, `du`, and `v` in IBP tables alongside U-Substitution and back-substitution steps.
