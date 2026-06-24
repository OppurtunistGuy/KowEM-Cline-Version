export function validateGameState(state) {
  if (!state || typeof state !== 'object') {
    throw new Error('Invalid state: not an object');
  }

  // Ensure level1 object exists in full shape, then ensure level1.answers is an array
  if (!state.level1 || typeof state.level1 !== 'object') {
    console.warn('Fixing missing level1 object');
    state.level1 = {
      questionIndex: 0,
      answers: [],
      currentRoundA: null,
      skipsUsed: { A: 0, B: 0 },
      timerExpiredStreak: { A: 0, B: 0 },
    };
  }
  if (!Array.isArray(state.level1.answers)) {
    console.warn('Fixing corrupted level1.answers');
    state.level1.answers = [];
  }

  // Ensure level2 object exists in full shape, then ensure level2.answers is an array
  if (!state.level2 || typeof state.level2 !== 'object') {
    console.warn('Fixing missing level2 object');
    state.level2 = {
      selectedCategoryId: null,
      cardIndex: 0,
      answers: [],
      currentRoundA: null,
      usedCards: {},
    };
  }
  if (!Array.isArray(state.level2.answers)) {
    console.warn('Fixing corrupted level2.answers');
    state.level2.answers = [];
  }

  // Ensure level3 object exists in full shape, then ensure level3.answers is an array.
  // level3 was previously omitted by saveState() entirely, so old localStorage
  // entries (and any future write that skips it) must not crash here, and the
  // fallback must include `deck` since the reducer reads deck.length directly.
  if (!state.level3 || typeof state.level3 !== 'object') {
    console.warn('Fixing missing level3 object');
    state.level3 = {
      deck: [],
      cardIndex: 0,
      selectedCategory: null,
      answers: [],
      currentRoundA: null,
    };
  }
  if (!Array.isArray(state.level3.answers)) {
    console.warn('Fixing corrupted level3.answers');
    state.level3.answers = [];
  }
  if (!Array.isArray(state.level3.deck)) {
    console.warn('Fixing corrupted level3.deck');
    state.level3.deck = [];
  }

  // sessionMode and remoteSession were also previously omitted by saveState().
  // Default them so consumers (e.g. RemoteLobby reading remoteSession.isHost)
  // never read off an undefined object after a restore.
  if (typeof state.sessionMode !== 'string') {
    state.sessionMode = 'local';
  }
  if (!state.remoteSession || typeof state.remoteSession !== 'object') {
    state.remoteSession = { code: null, isHost: false, partnerId: null, partnerName: null };
  }

  return state;
}
