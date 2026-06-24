/**
 * checkGoTransitions.js
 *
 * Static safety check for the GO-dispatch / VALID_TRANSITIONS desync bug
 * class that caused the Phase 1A crashes (remote-setup -> remote-create,
 * remote-setup -> remote-join, setup -> landing, l1-question -> landing,
 * and the SessionRecovery self-transition).
 *
 * In this codebase, manual UI navigation goes through one of two
 * equivalent call shapes:
 *   1. dispatch({ type: "GO", phase: "some-literal-phase" })
 *   2. go("some-literal-phase")   -- a thin wrapper around (1), defined
 *      once in gameStore.js
 *
 * Both are scanned. A GO call with a non-literal argument (e.g.
 * go(state.phase), used by SessionRecovery for its self-transition) is
 * reported separately and not treated as a failure: its target can't be
 * known statically, and stateMachine.js's canTransition() already
 * special-cases from === to as always valid, so any such call is safe
 * regardless of which phase it resolves to at runtime.
 *
 * This module has no dependency on Jest, React, or a DOM -- it can be
 * run directly with `node checkGoTransitions.js` from this directory, or
 * imported by a test runner (see __tests__/goTransitionCoverage.test.js).
 */

const fs = require("fs");
const path = require("path");

const SRC_ROOT = path.resolve(__dirname, "..");

// Matches: dispatch({ type: "GO", phase: "literal-phase" })
// Tolerates either quote style and arbitrary whitespace, matching every
// occurrence found in this codebase (see screens/*.jsx, pages/*.jsx).
const DISPATCH_GO_RE =
  /dispatch\(\s*\{\s*type:\s*["']GO["']\s*,\s*phase:\s*["']([a-z0-9-]+)["']\s*\}\s*\)/g;

// Matches: go("literal-phase")  -- the shared helper wrapper.
// A bare identifier or expression argument (e.g. go(state.phase)) will not
// match this pattern and is intentionally not flagged as a violation --
// see getDynamicGoCalls() below for surfacing those separately.
const GO_HELPER_RE = /\bgo\(\s*["']([a-z0-9-]+)["']\s*\)/g;

// Matches: go(<non-string-literal expression>) -- used only for reporting,
// never for pass/fail, since the target phase can't be resolved statically.
const GO_HELPER_DYNAMIC_RE = /\bgo\(\s*([^"'][^)]*)\)/g;

function listSourceFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "__tests__") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listSourceFiles(full, acc);
    } else if (/\.(js|jsx)$/.test(entry.name) && entry.name !== "checkGoTransitions.js") {
      // checkGoTransitions.js (this file) is excluded: its own comments and
      // regex source contain example "GO"/go(...) text that would otherwise
      // be misdetected as real call sites.
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Loads VALID_TRANSITIONS from stateMachine.js without using `import`,
 * so this module can run under plain Node (no Babel/ESM step needed).
 * stateMachine.js only uses `export function`, never `export default`
 * or a build-tool-specific syntax, so a regex extraction of the object
 * literal is reliable and avoids needing a JS parser dependency.
 */
function loadValidTransitions() {
  const src = fs.readFileSync(
    path.join(SRC_ROOT, "utils", "stateMachine.js"),
    "utf8"
  );
  const match = src.match(/const VALID_TRANSITIONS\s*=\s*(\{[\s\S]*?\n\});/);
  if (!match) {
    throw new Error(
      "Could not locate VALID_TRANSITIONS in stateMachine.js -- has its declaration shape changed?"
    );
  }
  // eslint-disable-next-line no-new-func
  return Function(`"use strict"; return (${match[1]});`)();
}

/**
 * Loads the SCREENS registry keys from pages/Game.jsx without a JS parser,
 * for the orphan-screen check. Looks for `"phase-name": Component` entries
 * inside the SCREENS object literal.
 */
function loadScreenKeys() {
  const src = fs.readFileSync(path.join(SRC_ROOT, "pages", "Game.jsx"), "utf8");
  const match = src.match(/const SCREENS\s*=\s*\{([\s\S]*?)\n\};/);
  if (!match) {
    throw new Error(
      "Could not locate SCREENS in pages/Game.jsx -- has its declaration shape changed?"
    );
  }
  const keys = [];
  const keyRe = /["']([a-z0-9-]+)["']\s*:/g;
  let m;
  while ((m = keyRe.exec(match[1]))) keys.push(m[1]);
  return keys;
}

/**
 * Scans every .js/.jsx file under src/ (excluding __tests__ dirs) for GO
 * dispatch call sites, both literal and dynamic.
 *
 * Returns:
 *   literalCalls:  [{ file, line, phase }]   -- statically known targets
 *   dynamicCalls:  [{ file, line, expr }]    -- target not knowable statically
 */
function scanGoCallSites() {
  const literalCalls = [];
  const dynamicCalls = [];

  for (const file of listSourceFiles(SRC_ROOT)) {
    const relFile = path.relative(SRC_ROOT, file);
    const text = fs.readFileSync(file, "utf8");
    const lines = text.split("\n");

    function recordAllMatches(re, handler) {
      for (let i = 0; i < lines.length; i++) {
        re.lastIndex = 0;
        let m;
        while ((m = re.exec(lines[i]))) {
          handler(m, i + 1);
        }
      }
    }

    recordAllMatches(new RegExp(DISPATCH_GO_RE), (m, lineNo) => {
      literalCalls.push({ file: relFile, line: lineNo, phase: m[1] });
    });

    recordAllMatches(new RegExp(GO_HELPER_RE), (m, lineNo) => {
      literalCalls.push({ file: relFile, line: lineNo, phase: m[1] });
    });

    // Dynamic go(...) calls: anything go() is called with that ISN'T a
    // string literal (e.g. go(state.phase)). Skip the definition site of
    // go itself in gameStore.js (`const go = useCallback((phase) => {`).
    if (relFile !== path.join("store", "gameStore.js")) {
      recordAllMatches(new RegExp(GO_HELPER_DYNAMIC_RE), (m, lineNo) => {
        dynamicCalls.push({ file: relFile, line: lineNo, expr: m[1].trim() });
      });
    }
  }

  // De-duplicate: the literal regexes can both match the same dispatch(...)
  // call shape if go() itself is implemented as dispatch({type:"GO",...})
  // on the same line as a literal -- not the case in this codebase today,
  // but de-duping by file+line+phase keeps this robust either way.
  const seen = new Set();
  const dedupedLiteral = literalCalls.filter((c) => {
    const key = `${c.file}:${c.line}:${c.phase}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { literalCalls: dedupedLiteral, dynamicCalls };
}

/**
 * Returns the full set of phases VALID_TRANSITIONS knows about -- every
 * key, plus every phase listed as a target anywhere. A GO call to any
 * phase outside this set means the state machine has no idea the
 * destination exists, which is exactly the bug class this check exists
 * to catch.
 */
function getKnownPhases(validTransitions) {
  const known = new Set(Object.keys(validTransitions));
  for (const targets of Object.values(validTransitions)) {
    for (const t of targets) known.add(t);
  }
  return known;
}

/**
 * Main check: every literal GO-dispatch phase must be known to
 * VALID_TRANSITIONS (as a key or as some phase's listed target).
 *
 * Returns { ok, violations, literalCalls, dynamicCalls, knownPhases, screenKeys, orphanScreens }
 */
function runCheck() {
  const validTransitions = loadValidTransitions();
  const knownPhases = getKnownPhases(validTransitions);
  const screenKeys = loadScreenKeys();
  const { literalCalls, dynamicCalls } = scanGoCallSites();

  const violations = literalCalls.filter((c) => !knownPhases.has(c.phase));

  // Orphan-screen check: a screen registered in SCREENS that never
  // appears anywhere in VALID_TRANSITIONS (neither as a key nor as a
  // target) is unreachable via any GO call and is very likely dead code
  // left over from a partial migration (see l3-how-it-works in the audit).
  const orphanScreens = screenKeys.filter((s) => !knownPhases.has(s));

  return {
    ok: violations.length === 0,
    violations,
    literalCalls,
    dynamicCalls,
    knownPhases: Array.from(knownPhases).sort(),
    screenKeys,
    orphanScreens,
  };
}

module.exports = {
  runCheck,
  scanGoCallSites,
  loadValidTransitions,
  loadScreenKeys,
  getKnownPhases,
};

// Allow running standalone: `node checkGoTransitions.js`
if (require.main === module) {
  const result = runCheck();

  console.log("=== GO-dispatch destinations found ===");
  for (const c of result.literalCalls) {
    const isKnown = result.knownPhases.includes(c.phase);
    console.log(`  ${c.file}:${c.line}  ->  "${c.phase}"  ${isKnown ? "" : "  [UNKNOWN PHASE]"}`);
  }

  if (result.dynamicCalls.length > 0) {
    console.log("\n=== Dynamic go(...) calls (target not statically known, not checked) ===");
    for (const c of result.dynamicCalls) {
      console.log(`  ${c.file}:${c.line}  ->  go(${c.expr})`);
    }
  }

  if (result.orphanScreens.length > 0) {
    console.log("\n=== Orphan screens (registered in SCREENS, unreachable via any GO transition) ===");
    for (const s of result.orphanScreens) {
      console.log(`  "${s}"`);
    }
  }

  console.log("\n=== Result ===");
  if (result.ok) {
    console.log(`PASS: all ${result.literalCalls.length} GO-dispatch destinations exist in VALID_TRANSITIONS.`);
    process.exit(0);
  } else {
    console.log(`FAIL: ${result.violations.length} GO-dispatch destination(s) are missing from VALID_TRANSITIONS:`);
    for (const v of result.violations) {
      console.log(`  ${v.file}:${v.line}  ->  "${v.phase}"  is not a known phase`);
    }
    process.exit(1);
  }
}
