import { clampLevel, DEFAULT_LEVEL } from './difficulty.js';

/**
 * Local-only progress persistence (no accounts). Everything lives under one
 * versioned localStorage key and degrades to in-memory storage when
 * localStorage is unavailable (e.g. private browsing or blocked cookies).
 */
export const STORAGE_KEY = 'find-mr-wiggles:progress';
export const SCHEMA_VERSION = 3;

export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    settings: { difficulty: DEFAULT_LEVEL, reducedMotion: false },
    scenes: {},
    discoveries: {},
  };
}

/** Bonus finds per scene: the scene's pigeon and Slippery Sid (ISO time first logged, or null). */
export const DISCOVERY_KEYS = Object.freeze(['pigeon', 'baddie']);

function sanitiseDiscoveries(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, rec] of Object.entries(raw)) {
    if (!rec || typeof rec !== 'object') continue;
    const clean = {};
    for (const key of DISCOVERY_KEYS) if (typeof rec[key] === 'string' && !Number.isNaN(Date.parse(rec[key]))) clean[key] = rec[key];
    if (Object.keys(clean).length) out[id] = clean;
  }
  return out;
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

function reportStorageError(error) {
  console.warn(error.message, error);
}

function resolveStorage(storage, onError) {
  if (storage) return storage;
  try {
    const ls = globalThis.localStorage;
    if (!ls) throw new Error('localStorage is not supported');
    return ls;
  } catch (cause) {
    onError(new Error('Local progress storage is unavailable. Progress will only last for this visit.', { cause }));
    return memoryStorage();
  }
}

function sanitiseSceneRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const best = {};
  if (raw.best && typeof raw.best === 'object') {
    for (const [level, ms] of Object.entries(raw.best)) {
      const lv = clampLevel(level);
      if (Number.isFinite(ms) && ms > 0) best[lv] = Math.round(ms);
    }
  }
  return {
    completed: Boolean(raw.completed),
    plays: Number.isFinite(raw.plays) && raw.plays >= 0 ? Math.floor(raw.plays) : 0,
    best,
    stars: Number.isFinite(raw.stars) ? Math.min(3, Math.max(0, Math.floor(raw.stars))) : 0,
    lastCompletedAt: typeof raw.lastCompletedAt === 'string' ? raw.lastCompletedAt : null,
  };
}

/** Parse and validate a save, reporting invalid data before using in-memory defaults. */
export function parseState(json, { onError = reportStorageError } = {}) {
  return readState(json, onError).state;
}

function readState(json, onError) {
  const state = defaultState();
  const unchanged = { state, needsMigration: false };
  if (!json) return unchanged;
  let raw;
  try {
    raw = JSON.parse(json);
  } catch (cause) {
    onError(new Error('Saved progress could not be parsed. Playing with fresh in-memory progress.', { cause }));
    return unchanged;
  }
  if (!raw || typeof raw !== 'object' || ![1, 2, SCHEMA_VERSION].includes(raw.version)) {
    onError(new Error('Saved progress has an unsupported format. Playing with fresh in-memory progress.'));
    return unchanged;
  }
  if (raw.settings && typeof raw.settings === 'object') {
    state.settings.difficulty = clampLevel(raw.settings.difficulty ?? DEFAULT_LEVEL);
    state.settings.reducedMotion = Boolean(raw.settings.reducedMotion);
  }
  // Optional: the last version whose release notes the player opened.
  if (typeof raw.seenVersion === 'string' && /^\d+\.\d+\.\d+$/.test(raw.seenVersion)) state.seenVersion = raw.seenVersion;
  // One-way v2 migration: only the moving-game history survives, regardless of
  // the old selection. v1 and v3 both keep their records at the top level.
  const scenes = raw.version === 2 ? raw.modes?.animated?.scenes : raw.scenes;
  if (scenes && typeof scenes === 'object') {
    for (const [id, rec] of Object.entries(scenes)) {
      const clean = sanitiseSceneRecord(rec);
      if (clean) state.scenes[id] = clean;
    }
  }
  // Additive field (older v3 saves simply have none yet).
  state.discoveries = sanitiseDiscoveries(raw.discoveries);
  return { state, needsMigration: raw.version !== SCHEMA_VERSION };
}

export function starsFor({ hintsUsed = 0, misses = 0 } = {}) {
  if (hintsUsed === 0 && misses <= 2) return 3;
  if (hintsUsed <= 1 && misses <= 6) return 2;
  return 1;
}

export function createProgressStore({ storage, key = STORAGE_KEY, onError = reportStorageError, appVersion = null } = {}) {
  const backend = resolveStorage(storage, onError);
  const saved = safeGet(backend, key, onError);
  const loaded = readState(saved, onError);
  let state = loaded.state;
  // New players start up to date; only returning players are told about an update.
  if (!saved && appVersion) state.seenVersion = appVersion;

  function persist() {
    try {
      backend.setItem(key, JSON.stringify(state));
    } catch (cause) {
      onError(new Error('Progress could not be saved on this device. Your current progress remains in memory.', { cause }));
    }
  }

  if (loaded.needsMigration) persist();

  return {
    getState: () => structuredClone(state),
    getSettings: () => ({ ...state.settings }),

    setDifficulty(level) {
      state.settings.difficulty = clampLevel(level);
      persist();
      return state.settings.difficulty;
    },

    setReducedMotion(on) {
      state.settings.reducedMotion = Boolean(on);
      persist();
    },

    /** True until the player has opened the release notes for `version` (returning players only). */
    isNewVersion(version) {
      return state.seenVersion !== version;
    },

    markVersionSeen(version) {
      if (state.seenVersion === version) return;
      state.seenVersion = version;
      persist();
    },

    getScene(id) {
      const rec = state.scenes[id];
      return rec ? structuredClone(rec) : null;
    },

    isCompleted: (id) => Boolean(state.scenes[id]?.completed),

    /** Scenes unlock in order: the first is always open; each completion opens the next. */
    isUnlocked(sceneIds, id) {
      const { scenes } = state;
      const index = sceneIds.indexOf(id);
      if (index < 0) return false;
      if (index === 0 || scenes[id]?.completed) return true;
      return Boolean(scenes[sceneIds[index - 1]]?.completed);
    },

    /** The scene "Play" should launch: first incomplete unlocked scene, else the first. */
    nextSceneId(sceneIds) {
      const { scenes } = state;
      for (const id of sceneIds) {
        if (!scenes[id]?.completed) return this.isUnlocked(sceneIds, id) ? id : sceneIds[0];
      }
      return sceneIds[0];
    },

    recordCompletion(id, { timeMs, difficulty, hintsUsed = 0, misses = 0, now = new Date() }) {
      const { scenes } = state;
      const level = clampLevel(difficulty);
      const rec = scenes[id] ?? { completed: false, plays: 0, best: {}, stars: 0, lastCompletedAt: null };
      const previousBest = rec.best[level];
      const isBest = !previousBest || timeMs < previousBest;
      const stars = starsFor({ hintsUsed, misses });
      rec.completed = true;
      rec.plays += 1;
      if (isBest) rec.best[level] = Math.round(timeMs);
      rec.stars = Math.max(rec.stars, stars);
      rec.lastCompletedAt = now.toISOString();
      scenes[id] = rec;
      persist();
      return { isBest, stars, previousBest: previousBest ?? null };
    },

    getDiscoveries(id) {
      return { ...state.discoveries[id] };
    },

    /** Log a bonus find. Returns whether it is new; repeat finds keep the first date. */
    recordDiscovery(id, kind, { now = new Date() } = {}) {
      if (!DISCOVERY_KEYS.includes(kind)) throw new Error(`Unknown discovery: ${kind}`);
      const rec = state.discoveries[id] ?? {};
      if (rec[kind]) return { isNew: false, at: rec[kind] };
      rec[kind] = now.toISOString();
      state.discoveries[id] = rec;
      persist();
      return { isNew: true, at: rec[kind] };
    },

    reset() {
      const { settings, seenVersion } = state;
      state = defaultState();
      state.settings = { ...settings };
      if (seenVersion) state.seenVersion = seenVersion;
      persist();
    },
  };
}

function safeGet(backend, key, onError) {
  try {
    return backend.getItem(key);
  } catch (cause) {
    onError(new Error('Saved progress could not be read on this device. Playing with fresh in-memory progress.', { cause }));
    return null;
  }
}

export function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
