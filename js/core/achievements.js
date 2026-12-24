/**
 * Achievements, derived entirely from saved progress (scene completions and
 * bonus discoveries). Nothing extra is persisted, so they can never drift out
 * of sync with the logbook, and "Reset progress" clears them too.
 */
const count = (sceneIds, test) => sceneIds.filter(test).length;
const wiggles = (s) => (id) => Boolean(s.scenes?.[id]?.completed);
const found = (s, kind) => (id) => Boolean(s.discoveries?.[id]?.[kind]);
const everything = (s) => (id) => wiggles(s)(id) && found(s, 'pigeon')(id) && found(s, 'baddie')(id);

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first-find', icon: '🔍', title: 'Found Him!', description: 'Find Mr. Wiggles for the first time.', have: (s, ids) => count(ids, wiggles(s)), need: () => 1 },
  { id: 'wiggles-all', icon: '🎩', title: 'Wiggles Whisperer', description: 'Find Mr. Wiggles in every scene.', have: (s, ids) => count(ids, wiggles(s)), need: (ids) => ids.length },
  { id: 'pigeon-first', icon: '🐦', title: 'Bird Spotter', description: 'Find one of the special pigeons.', have: (s, ids) => count(ids, found(s, 'pigeon')), need: () => 1 },
  { id: 'pigeon-all', icon: '🪶', title: 'Pigeon Fancier', description: 'Find the special pigeon in every scene.', have: (s, ids) => count(ids, found(s, 'pigeon')), need: (ids) => ids.length },
  { id: 'sid-first', icon: '🚨', title: 'Caught in the Act', description: 'Spot Slippery Sid up to no good.', have: (s, ids) => count(ids, found(s, 'baddie')), need: () => 1 },
  { id: 'sid-all', icon: '🦹', title: 'Most Wanted', description: 'Spot Slippery Sid in every scene.', have: (s, ids) => count(ids, found(s, 'baddie')), need: (ids) => ids.length },
  { id: 'full-house', icon: '⭐', title: 'Full House', description: 'Find Mr. Wiggles, the pigeon and Sid in the same scene.', have: (s, ids) => Math.min(1, count(ids, everything(s))), need: () => 1 },
  { id: 'seen-it-all', icon: '🏆', title: 'Seen It All', description: 'Find everything in every scene.', have: (s, ids) => count(ids, everything(s)), need: (ids) => ids.length },
].map(Object.freeze));

/** Every achievement with its progress for a saved state. */
export function achievementProgress(state, sceneIds) {
  return ACHIEVEMENTS.map((a) => {
    const need = a.need(sceneIds);
    const have = Math.min(need, a.have(state, sceneIds));
    return { id: a.id, icon: a.icon, title: a.title, description: a.description, have, need, earned: have >= need };
  });
}

export function earnedIds(state, sceneIds) {
  return new Set(achievementProgress(state, sceneIds).filter((a) => a.earned).map((a) => a.id));
}

/** Achievements earned in `after` but not in `before`. */
export function newlyEarned(before, after, sceneIds) {
  const had = earnedIds(before, sceneIds);
  return achievementProgress(after, sceneIds).filter((a) => a.earned && !had.has(a.id));
}
