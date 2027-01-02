import { create } from 'zustand';

type AuthState = {
  token: string | null;
  email: string | null;
  isAuthenticated: boolean;
  setAuth: (token: string, email: string) => void;
  clearAuth: () => void;
  hydrate: () => void;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  email: null,
  isAuthenticated: false,
  setAuth: (token, email) => {
    if (get().email !== email) useMentorStore.getState().clearSessionKey();
    if (typeof window !== 'undefined') {
      localStorage.setItem('career-path-auth-token', token);
      localStorage.setItem('career-path-auth-email', email);
    }
    set({ token, email, isAuthenticated: true });
  },
  clearAuth: () => {
    useMentorStore.getState().clearSessionKey();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('career-path-auth-token');
      localStorage.removeItem('career-path-auth-email');
    }
    set({ token: null, email: null, isAuthenticated: false });
  },
  hydrate: () => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('career-path-auth-token');
      const email = localStorage.getItem('career-path-auth-email');
      if (token && email) {
        if (get().email !== email) useMentorStore.getState().clearSessionKey();
        set({ token, email, isAuthenticated: true });
      }
    }
  },
}));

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

function persistPublicMentorSettings(settings: StoredMentorSettings): boolean {
  try {
    localStorage.setItem(MENTOR_STORAGE_KEY, JSON.stringify(publicMentorSettings(settings)));
    return true;
  } catch {
    // Storage can be unavailable. Do not log or serialize the in-memory key.
    return false;
  }
}

export const useMentorStore = create<MentorState>((set, get) => ({
  ...defaults,
  apiKey: "",
  hydrated: false,
  storageCleanupUnconfirmed: false,
  clearSessionKey: () => set({ apiKey: "" }),
  updateSettings: (partial) => {
    const current = get();
    const publicFields = publicMentorSettings({ ...current, ...partial });
    // Only the active tab's process state keeps the credential.
    set({
      ...publicFields,
      apiKey: typeof partial.apiKey === "string" ? partial.apiKey : current.apiKey,
      hydrated: true,
    });
    if (typeof window !== "undefined") {
      set({ storageCleanupUnconfirmed: !persistPublicMentorSettings(publicFields) });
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
      const publicFields = publicMentorSettings(parsed);
      // Legacy records may contain a persisted key. Never read it into state.
      // Rewrite only this app's settings record, retaining its known nonsecret fields.
      const needsCleanup = Object.prototype.hasOwnProperty.call(parsed, "apiKey");
      const cleanupConfirmed = !needsCleanup || persistPublicMentorSettings(publicFields);
      set({
        ...(!alreadyHydrated ? publicFields : {}),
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
