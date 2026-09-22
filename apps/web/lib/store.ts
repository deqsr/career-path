import { create } from 'zustand';

type AuthState = {
  token: string | null;
  email: string | null;
  isAuthenticated: boolean;
  setAuth: (token: string, email: string) => void;
  clearAuth: () => void;
  hydrate: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  email: null,
  isAuthenticated: false,
  setAuth: (token, email) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('career-path-auth-token', token);
      localStorage.setItem('career-path-auth-email', email);
    }
    set({ token, email, isAuthenticated: true });
  },
  clearAuth: () => {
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

type MentorState = MentorSettings & {
  updateSettings: (partial: Partial<MentorSettings>) => void;
  hydrate: () => void;
};

export const useMentorStore = create<MentorState>((set, get) => ({
  apiBaseUrl: 'http://localhost:20128/v1',
  model: 'auto/claude-opus',
  apiKey: '',
  fallbacks: 'deepseek-chat,auto/claude-sonnet',
  updateSettings: (partial) => {
    const next = { ...get(), ...partial };
    set(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('career-path-mentor-settings', JSON.stringify(next));
    }
  },
  hydrate: () => {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('career-path-mentor-settings');
        if (stored) {
          const parsed = JSON.parse(stored);
          set({
            apiBaseUrl: parsed.apiBaseUrl || 'http://localhost:20128/v1',
            model: parsed.model || 'auto/claude-opus',
            apiKey: parsed.apiKey || '',
            fallbacks: parsed.fallbacks || 'deepseek-chat,auto/claude-sonnet',
          });
        }
      } catch { /* ignore */ }
    }
  },
}));

