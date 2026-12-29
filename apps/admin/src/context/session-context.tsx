"use client";

import { api, ApiError, send } from "@/api";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type Session = { publicName: string; expiresAt: string };
export type Credentials = { loginName: string; password: string };
type SessionNotice =
  { key: "expired" | "invalidCredentials" } | { message: string } | null;

interface SessionContextValue {
  session: Session | null | undefined;
  notice: SessionNotice;
  expire: () => void;
  signIn: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export default function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [notice, setNotice] = useState<SessionNotice>(null);

  useEffect(() => {
    const request = new AbortController();
    void api<Session>("/session", { signal: request.signal })
      .then(setSession)
      .catch((error: unknown) => {
        if (request.signal.aborted) return;
        if (!(error instanceof ApiError && error.status === 401)) {
          setNotice({ message: (error as Error).message });
        }
        setSession(null);
      });
    return () => request.abort();
  }, []);

  const expire = useCallback(() => {
    setSession(null);
    setNotice({ key: "expired" });
  }, []);

  useEffect(() => {
    if (!session) return;
    const timer = setTimeout(
      expire,
      Math.max(0, Date.parse(session.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [expire, session]);

  async function signIn(credentials: Credentials) {
    setNotice(null);
    try {
      await send("/session", "POST", credentials);
      setSession(await api<Session>("/session"));
    } catch (error) {
      setNotice(
        error instanceof ApiError && error.status === 401
          ? { key: "invalidCredentials" }
          : { message: (error as Error).message },
      );
    }
  }

  async function signOut() {
    setNotice(null);
    try {
      await send("/session/logout", "POST");
      setSession(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) expire();
      else setNotice({ message: (error as Error).message });
    }
  }

  return (
    <SessionContext.Provider
      value={{ session, notice, expire, signIn, signOut }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("SessionProvider is required");
  return value;
}
