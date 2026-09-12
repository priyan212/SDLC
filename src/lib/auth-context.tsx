import { createContext, useContext, useState, type ReactNode } from "react";
import type { User } from "../mock/types";
import { allUsers } from "../mock";

const STORAGE_KEY = "attendance-intel:session-user-id";

interface AuthContextValue {
  user: User | null;
  /** Looks up an account by email or id (case-insensitive on email). Returns false if none match. */
  login: (identifier: string) => boolean;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredUserId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredUserId(userId: string | null) {
  try {
    if (userId) localStorage.setItem(STORAGE_KEY, userId);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be unavailable (private browsing, disabled cookies) — the
    // session just won't survive a reload, which is an acceptable fallback.
  }
}

function findUser(identifier: string): User | null {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return null;
  return (
    allUsers.find(
      (u) => u.email.toLowerCase() === normalized || u.id.toLowerCase() === normalized,
    ) ?? null
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const storedId = readStoredUserId();
    return storedId ? (allUsers.find((u) => u.id === storedId) ?? null) : null;
  });

  function login(identifier: string): boolean {
    const found = findUser(identifier);
    if (!found) return false;
    setUser(found);
    writeStoredUserId(found.id);
    return true;
  }

  function logout() {
    setUser(null);
    writeStoredUserId(null);
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
