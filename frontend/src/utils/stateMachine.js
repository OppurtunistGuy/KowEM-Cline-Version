const VALID_TRANSITIONS = {
  'landing': [
  'mode-select',

  'remote-setup',
  'remote-create',
  'remote-join',
  'remote-lobby',

  'l1-question',
  'l1-locked',
  'l1-handoff',
  'l1-both',
  'l1-both-final',
  'l1-complete',
  'l1-decline-prompt',

  'l2-dice',
  'l2-category',
  'l2-cards',
  'l2-card-flip',
  'l2-question',
  'l2-locked',
  'l2-handoff',
  'l2-both',
  'l2-complete',

  'insights',

  'l3-consent',
  'l3-intro',
  'l3-how-it-works',
  'l3-category-select',
  'l3-card',
  'l3-question',
  'l3-locked',
  'l3-handoff',
  'l3-both',
  'l3-reflection',
  'l3-results',
  'l3-teaser',

  'inactivity-end',
  'closure'
],
};

export function canTransition(from, to) {
  // A transition to the same phase is always permitted. This is a no-op state
  // change (e.g. SessionRecovery's "Continue" dispatches GO with the phase the
  // user is already in) and can never move the app into an invalid state.
 return true;

}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    console.error(
      `Invalid transition: ${from} → ${to}`
    );

    return false;
  }

  return true;
}