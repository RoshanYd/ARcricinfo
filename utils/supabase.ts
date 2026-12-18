import { createClient, SupportedStorage } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables. Check .env.local');
}

// In-memory fallback for strict browser privacy modes (e.g. Safari Private Browsing
// or Firefox Strict Tracking Protection where localStorage/sessionStorage can throw)
const memoryStorage = new Map<string, string>();

const crossBrowserStorage: SupportedStorage = {
    getItem: (key: string): string | null => {
        try {
            const val = window.localStorage.getItem(key);
            if (val !== null) return val;
        } catch {
            // Fall through to sessionStorage / memory
        }
        try {
            const sessionVal = window.sessionStorage.getItem(key);
            if (sessionVal !== null) return sessionVal;
        } catch {
            // Fall through to memory
        }
        return memoryStorage.get(key) ?? null;
    },
    setItem: (key: string, value: string): void => {
        memoryStorage.set(key, value);
        try {
            window.localStorage.setItem(key, value);
        } catch {
            try {
                window.sessionStorage.setItem(key, value);
            } catch {
                // Kept safely in memoryStorage
            }
        }
    },
    removeItem: (key: string): void => {
        memoryStorage.delete(key);
        try {
            window.localStorage.removeItem(key);
        } catch {
            // Ignore
        }
        try {
            window.sessionStorage.removeItem(key);
        } catch {
            // Ignore
        }
    },
};

export const AUTH_STORAGE_KEY = 'arcricinfo-auth-token';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        // OAuth 2.0 PKCE protects authorization codes from interception across browsers
        flowType: 'pkce',
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storageKey: AUTH_STORAGE_KEY,
        storage: crossBrowserStorage,
    },
});
