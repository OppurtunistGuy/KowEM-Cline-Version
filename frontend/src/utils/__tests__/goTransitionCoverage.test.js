/**
 * Regression test for the GO-dispatch / VALID_TRANSITIONS desync bug class.
 *
 * This exact bug has happened twice now:
 *   1. l1-both-final -> l1-complete was missing (see
 *      docs/STATE-MACHINE-MISMATCH-REPORT.md), fixed in an earlier sprint.
 *   2. The entire remote-play branch (remote-setup -> remote-create/-join,
 *      remote-create/-join -> remote-lobby, remote-lobby -> setup) plus the
 *      setup -> landing and l1-question -> landing back/exit navigation,
 *      and SessionRecovery's self-transition were all missing -- found and
 *      fixed in Fix Phase 1A.
 *
 * This test exists so a third occurrence fails CI instead of shipping.
 * See src/utils/checkGoTransitions.js for the scanning logic itself; this
 * file only asserts on its output.
 */

const { runCheck } = require("../checkGoTransitions");

describe("GO-dispatch transition coverage", () => {
  let result;

  beforeAll(() => {
    result = runCheck();
  });

  test("every literal GO-dispatch / go() destination exists in VALID_TRANSITIONS", () => {
    if (!result.ok) {
      const details = result.violations
        .map((v) => `  ${v.file}:${v.line} -> "${v.phase}"`)
        .join("\n");
      throw new Error(
        `Found ${result.violations.length} GO-dispatch destination(s) with no matching entry in VALID_TRANSITIONS:\n${details}\n\n` +
          `Add the missing phase to VALID_TRANSITIONS in src/utils/stateMachine.js. ` +
          `This is the same bug class documented in docs/STATE-MACHINE-MISMATCH-REPORT.md ` +
          `and fixed in Fix Phase 1A -- it has now happened more than once.`
      );
    }
    expect(result.violations).toEqual([]);
  });

  test("sanity check: scanner is actually finding call sites (not silently scanning nothing)", () => {
    // Guards against the scanner itself silently breaking (e.g. a refactor
    // changes the dispatch/go() call shape and the regexes stop matching
    // anything, which would make the test above pass for the wrong reason).
    expect(result.literalCalls.length).toBeGreaterThan(10);
  });

  test("no orphan screens: every entry in Game.jsx's SCREENS registry is reachable via some GO transition", () => {
    // A registered screen that never appears in VALID_TRANSITIONS (as a key
    // or as a target) can only be reached, if at all, through a non-GO
    // action path -- or not at all. This catches leftovers from partial
    // migrations (see l3-how-it-works in the audit report, which was left
    // registered and styled after its content was merged elsewhere).
    //
    // This is intentionally a warning-style log rather than a hard failure:
    // some screens are legitimately reached only through reducer-internal
    // action types (e.g. l2-dice, l3-card) rather than GO, so an orphan
    // here is a signal to investigate, not proof of a bug on its own.
    if (result.orphanScreens.length > 0) {
      console.warn(
        `\nScreens registered in SCREENS but absent from VALID_TRANSITIONS (investigate whether these are dead code or reached via a non-GO action path):\n` +
          result.orphanScreens.map((s) => `  "${s}"`).join("\n")
      );
    }
    // Known, audited exception: l3-how-it-works is confirmed dead code
    // (its content was merged into Level3Intro; see docs and the audit
    // report). Any OTHER orphan is new and should be investigated before
    // this assertion is loosened further.
    const unexpectedOrphans = result.orphanScreens.filter(
      (s) => s !== "l3-how-it-works"
    );
    expect(unexpectedOrphans).toEqual([]);
  });
});
