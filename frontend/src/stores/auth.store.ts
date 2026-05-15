"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import type { PublicUser, AuthResult } from "@/lib/types";
import { apiPost, setToken } from "@/lib/api";

interface AuthState {
  token: string | null;
  user: PublicUser | null;
  hydrated: boolean;

  login: (email: string, password: string) => Promise<PublicUser>;
  register: (input: {
    email: string;
    password: string;
    displayName: string;
    age?: number;
    address?: string;
  }) => Promise<PublicUser>;
  logout: () => void;
  refresh: () => Promise<void>;
  setHydrated: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),

      async login(email, password) {
        const data = await apiPost<AuthResult>("/auth/login", {
          email,
          password,
        });
        setToken(data.token);
        set({ token: data.token, user: data.user });
        return data.user;
      },

      async register(input) {
        const data = await apiPost<AuthResult>("/auth/register", input);
        setToken(data.token);
        set({ token: data.token, user: data.user });
        return data.user;
      },

      logout() {
        setToken(null);
        set({ token: null, user: null });
      },

      async refresh() {
        const token = get().token;
        if (!token) return;
        try {
          const user = await apiPost<PublicUser>("/users/me", {}, { token });
          set({ user });
        } catch {
          setToken(null);
          set({ token: null, user: null });
        }
      },
    }),
    {
      name: "chiba.auth",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ token: state.token, user: state.user }),
      onRehydrateStorage: () => (state) => {
        // Keep API client token in sync after hydration.
        if (state?.token) setToken(state.token);
        state?.setHydrated();
      },
    },
  ),
);
