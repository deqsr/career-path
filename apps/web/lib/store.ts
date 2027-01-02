import { create } from 'zustand';

const AUTH_TOKEN_KEY = 'career-path-auth-token';
const AUTH_EMAIL_KEY = 'career-path-auth-email';

type AuthState = {
  token: string | null;
  email: string | null;
  isAuthenticated: boolean;
  // In-memory, opaque generation; never a credential or identity in a React key.
  sessionEpoch: number;
  hasHydrated: boolean;
  setAuth: (token: string, email: string) => void;
  clearAuth: () => void;
  hydrate: () => void;
  syncExternalSession: () => void;
};

function readAuthStorage(): { token: string | null; email: string | null } | null {
  try {
    return { token: localStorage.getItem(AUTH_TOKEN_KEY), email: localStorage.getItem(AUTH_EMAIL_KEY) };
  } catch {
    return null;
  }
}

function validAuthPair(pair: { token: string | null; email: string | null } | null): pair is { token: string; email: string } {
  return !!pair?.token?.trim() && pair.token !== 'undefined' && pair.token !== 'null' && !!pair.email?.trim();
}

export const useAuthStore = create<AuthState>((set, get) => {
  function invalidate() {
    const current = get();
    useMentorStore.getState().clearSessionKey();
    set({
      token: null, email: null, isAuthenticated: false, hasHydrated: true,
      sessionEpoch: current.sessionEpoch + (current.token || current.isAuthenticated ? 1 : 0),
    });
  }
  return {
    token: null,
    email: null,
    isAuthenticated: false,
    sessionEpoch: 0,
    hasHydrated: false,
    setAuth: (token, email) => {
      if (!validAuthPair({ token, email })) {
        invalidate();
        throw new Error('Sign-in could not be confirmed.');
      }
      const current = get();
      const changed = current.token !== token || current.email !== email;
      if (changed) useMentorStore.getState().clearSessionKey();
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(AUTH_EMAIL_KEY, email);
          localStorage.setItem(AUTH_TOKEN_KEY, token);
        } catch {
          invalidate();
          throw new Error('Sign-in storage is unavailable.');
        }
      }
      set({ token, email, isAuthenticated: true, hasHydrated: true,
        sessionEpoch: current.sessionEpoch + (changed ? 1 : 0) });
    },
    clearAuth: () => {
      const current = get();
      const stored = typeof window !== 'undefined' ? readAuthStorage() : null;
      // Do not remove a newer session written by another tab.
      invalidate();
      if (stored && stored.token === current.token && stored.email === current.email) {
        try {
          localStorage.removeItem(AUTH_TOKEN_KEY);
          localStorage.removeItem(AUTH_EMAIL_KEY);
        } catch { /* The current tab still fails closed. */ }
      }
    },
    hydrate: () => {
      if (typeof window === 'undefined') return;
      if (get().hasHydrated) {
        get().syncExternalSession();
        return;
      }
      const pair = readAuthStorage();
      if (!validAuthPair(pair)) { invalidate(); return; }
      // Initial document load retains the existing login/demo restoration flow.
      useMentorStore.getState().clearSessionKey();
      set({ ...pair, isAuthenticated: true, hasHydrated: true,
        sessionEpoch: get().sessionEpoch + 1 });
    },
    syncExternalSession: () => {
      if (typeof window === 'undefined' || !get().hasHydrated) return;
      const current = get();
      if (!current.isAuthenticated) return;
      const pair = readAuthStorage();
      // Never adopt a changed account/token in an already open document.
      // Explicit sign-in establishes the next generation.
      if (!pair || pair.token !== current.token || pair.email !== current.email) invalidate();
    },
  };
});

export function isCurrentAuthSession(epoch: number): boolean {
  const current = useAuthStore.getState();
  if (!current.isAuthenticated || current.sessionEpoch !== epoch || !current.token) return false;
  const pair = typeof window !== 'undefined' ? readAuthStorage() : null;
  return !!pair && pair.token === current.token && pair.email === current.email;
}

// The layout owns this listener lifecycle; the handler is also useful at
// focus/pageshow after a suspended document has missed an event.
export function subscribeAuthStorageChanges(): () => void {
  if (typeof window === 'undefined') return () => {};
  const sync = () => useAuthStore.getState().syncExternalSession();
  const onStorage = (event: StorageEvent) => {
    if ((!event.storageArea || event.storageArea === localStorage) &&
        (event.key === null || event.key === AUTH_TOKEN_KEY || event.key === AUTH_EMAIL_KEY)) sync();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener('focus', sync);
  window.addEventListener('pageshow', sync);
  sync();
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('focus', sync);
    window.removeEventListener('pageshow', sync);
  };
}

type MentorSettings = {
  apiBaseUrl: string;
  model: string;
  apiKey: string;
  fallbacks: string;
};

type StoredMentorSettings = Omit<MentorSettings, "apiKey">;

type MentorState = MentorSettings & {
  hydrated: boolean;
  storageCleanupUnconfirmed: boolean;
  connectionFieldsSessionOnly: boolean;
  updateSettings: (partial: Partial<MentorSettings>) => void;
  clearSessionKey: () => void;
  hydrate: () => void;
};

const MENTOR_STORAGE_KEY = "career-path-mentor-settings";
const defaults: StoredMentorSettings = {
  apiBaseUrl: "http://localhost:20128/v1",
  model: "auto/claude-opus",
  fallbacks: "deepseek-chat,auto/claude-sonnet",
};

const SETTINGS_FIELDS = ["apiBaseUrl", "model", "fallbacks"] as const;
type PersistedMentorSettings = Partial<StoredMentorSettings>;

function publicMentorSettings(value: unknown): StoredMentorSettings {
  const settings = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  // Explicit empty values are deliberate, particularly an empty fallback chain.
  return {
    apiBaseUrl: typeof settings.apiBaseUrl === "string" ? settings.apiBaseUrl : defaults.apiBaseUrl,
    model: typeof settings.model === "string" ? settings.model : defaults.model,
    fallbacks: typeof settings.fallbacks === "string" ? settings.fallbacks : defaults.fallbacks,
  };
}

// A storage allowlist, not a model/request validator. Unrecognized custom
// settings can still be entered explicitly for the active tab.
function looksCredentialLike(value: string): boolean {
  return /(?:^|[\/.:_-])(?:sk|gh[pousr]|github_pat|xox[baprs]|akia)[_-][a-z0-9]/i.test(value)
    || /(?:^|[\/.:_-])(?:api[-_]?key|access[-_]?token|token|secret|password|bearer|credential)s?(?:$|[\/.:_-])/i.test(value)
    || /(?:^|[\/.:_-])[a-z0-9]{24,}(?:$|[\/.:_-])/i.test(value)
    || /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
}

function safeEndpoint(value: string): boolean {
  if (value.length > 256 || value !== value.trim() || /[\s%\\?#@]/.test(value)) return false;
  try {
    const parsed = new URL(value);
    if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) return false;
    const raw = value.match(/^https?:\/\/([^/]+)(\/.*)?$/i);
    if (!raw || looksCredentialLike(parsed.hostname) || (raw[2] || "/") !== parsed.pathname) return false;
    // Persist only common, recognizable API bases. An opaque provider path
    // may itself be a credential; keep such bases in active memory instead.
    return /^(?:\/|\/(?:v1|api|api\/v1|openai\/v1|api\/openai\/v1)\/?)$/.test(parsed.pathname);
  } catch { return false; }
}

function safeModel(value: string): boolean {
  return value.length > 0 && value.length <= 160 && value === value.trim()
    && /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(value)
    && !value.includes("..") && !value.includes("//") && !looksCredentialLike(value);
}

function safeFallbacks(value: string): boolean {
  if (value === "") return true;
  const entries = value.split(",").map(entry => entry.trim());
  return value.length <= 804 && entries.length <= 5 && entries.every(safeModel);
}

function persistentMentorFields(settings: StoredMentorSettings): PersistedMentorSettings {
  return {
    ...(safeEndpoint(settings.apiBaseUrl) ? { apiBaseUrl: settings.apiBaseUrl } : {}),
    ...(safeModel(settings.model) ? { model: settings.model } : {}),
    ...(safeFallbacks(settings.fallbacks) ? { fallbacks: settings.fallbacks } : {}),
  };
}

function sessionOnly(settings: StoredMentorSettings): boolean {
  const allowed = persistentMentorFields(settings);
  return SETTINGS_FIELDS.some(field => allowed[field] !== settings[field]);
}

function persistPublicMentorSettings(settings: PersistedMentorSettings): boolean {
  try {
    localStorage.setItem(MENTOR_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    // Storage can be unavailable. Do not log or serialize restricted fields.
    return false;
  }
}

export const useMentorStore = create<MentorState>((set, get) => ({
  ...defaults,
  apiKey: "",
  hydrated: false,
  storageCleanupUnconfirmed: false,
  connectionFieldsSessionOnly: false,
  clearSessionKey: () => {
    // Do not keep opaque connection credentials across login generations.
    const safe = persistentMentorFields(publicMentorSettings(get()));
    set({ ...defaults, ...safe, apiKey: "", connectionFieldsSessionOnly: false });
  },
  updateSettings: (partial) => {
    const current = get();
    const publicFields = publicMentorSettings({ ...current, ...partial });
    // Only the active tab's process state keeps the credential.
    set({
      ...publicFields,
      apiKey: typeof partial.apiKey === "string" ? partial.apiKey : current.apiKey,
      hydrated: true,
      connectionFieldsSessionOnly: sessionOnly(publicFields),
    });
    if (typeof window !== "undefined") {
      set({ storageCleanupUnconfirmed: !persistPublicMentorSettings(persistentMentorFields(publicFields)) });
    }
  },
  hydrate: () => {
    if (typeof window === "undefined") return;
    const alreadyHydrated = get().hydrated;
    try {
      const stored = localStorage.getItem(MENTOR_STORAGE_KEY);
      if (stored === null) {
        set({ hydrated: true, storageCleanupUnconfirmed: false });
        return;
      }
      const parsed: unknown = JSON.parse(stored);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        // No valid record to migrate; do not import, delete or echo unknown data.
        set({ hydrated: true, storageCleanupUnconfirmed: true });
        return;
      }
      const raw = parsed as Record<string, unknown>;
      const safe = persistentMentorFields(publicMentorSettings(raw));
      // Legacy credential-like fields are never imported. Rewrite only this
      // app's valid settings object, keeping its recognized safe fields.
      const needsCleanup = Object.prototype.hasOwnProperty.call(raw, "apiKey") ||
        SETTINGS_FIELDS.some(field => Object.prototype.hasOwnProperty.call(raw, field) && safe[field] !== raw[field]);
      const cleanRecord = Object.fromEntries(SETTINGS_FIELDS.flatMap(field =>
        typeof raw[field] === "string" && safe[field] !== undefined ? [[field, safe[field]]] : [])) as PersistedMentorSettings;
      const cleanupConfirmed = !needsCleanup || persistPublicMentorSettings(cleanRecord);
      set({
        ...(!alreadyHydrated ? { ...defaults, ...safe, connectionFieldsSessionOnly: false } : {}),
        hydrated: true,
        storageCleanupUnconfirmed: !cleanupConfirmed,
      });
    } catch {
      // A malformed/inaccessible legacy record cannot be safely confirmed cleaned.
      // Do not import any credential or disturb an active in-memory key.
      set({ hydrated: true, storageCleanupUnconfirmed: true });
    }
  },
}));
