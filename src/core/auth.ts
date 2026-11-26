import type { AuthProviderFn, AuthResult, MuseumAuthAPI } from '../types/museum';

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('WebCrypto SHA-256 unavailable in this runtime.');
}

/**
 * Modular authentication controller attached to `window.MuseumAuth`.
 * Contains zero hardcoded plaintext passwords. Connect any real backend auth
 * provider (Firebase, Supabase, JWT API) via `window.MuseumAuth.setProvider(fn)`,
 * or configure an external SHA-256 hash via `window.MuseumAuth.setPasscodeHash(hex)`.
 */
export function createMuseumAuth(): MuseumAuthAPI {
  let unlocked = false;
  let customProvider: AuthProviderFn | null = null;
  let expectedSha256Hex: string | null = null;
  const listeners = new Set<(state: boolean) => void>();

  const notify = () => {
    for (const listener of listeners) {
      listener(unlocked);
    }
  };

  const setUnlocked = (next: boolean) => {
    if (unlocked === next) return;
    unlocked = next;
    notify();
  };

  const api: MuseumAuthAPI = {
    version: '1.0.0',

    isUnlocked: () => unlocked,

    verifyPasscode: async (passcode: string): Promise<AuthResult> => {
      const trimmed = passcode.trim();
      if (!trimmed) {
        return { ok: false, reason: 'Please enter a passcode.' };
      }

      if (customProvider) {
        try {
          const valid = await customProvider(trimmed);
          if (valid) {
            setUnlocked(true);
            return { ok: true };
          }
          return { ok: false, reason: 'Passcode rejected by authentication provider.' };
        } catch {
          return {
            ok: false,
            reason: 'Authentication provider error. Please try again.'
          };
        }
      }

      if (expectedSha256Hex) {
        try {
          const digest = await sha256Hex(trimmed);
          if (digest.toLowerCase() === expectedSha256Hex.toLowerCase()) {
            setUnlocked(true);
            return { ok: true };
          }
          return {
            ok: false,
            reason: 'Incorrect passcode. Please check your entry and try again.'
          };
        } catch {
          return {
            ok: false,
            reason: 'Secure hash verification is unavailable in this browser.'
          };
        }
      }

      return {
        ok: false,
        reason:
          'No backend passcode provider is connected yet. Click "Prototype Demo Unlock" below to enter, or attach a provider to window.MuseumAuth.'
      };
    },

    demoUnlock: (): AuthResult => {
      setUnlocked(true);
      return { ok: true };
    },

    lock: () => {
      setUnlocked(false);
    },

    setProvider: (provider: AuthProviderFn | null) => {
      customProvider = provider;
    },

    setPasscodeHash: (sha256HexStr: string | null) => {
      expectedSha256Hex = sha256HexStr ? sha256HexStr.trim() : null;
    },

    subscribe: (listener: (state: boolean) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };

  return api;
}

export const museumAuth = createMuseumAuth();

if (typeof window !== 'undefined') {
  window.MuseumAuth = museumAuth;
}

