"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/store";
import { isTaskOffline } from "@/components/tasks/connection";

export type TaskDraftKind = "code" | "starter" | "failed" | "criteria" | "revealed";
export type DraftOwner = { id: string; token: string };
type Identity = { token: string; state: "verified" | "transient" | "changed"; owner: DraftOwner | null };
const authTokenKey = "career-path-auth-token";

// A JWT claim alone is not authentication. Match the server's actual profile
// identity, never the locally stored email or an unverified demo alias.
export function tokenSubject(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded: unknown = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")));
    const value = (decoded as { sub?: unknown } | null)?.sub;
    return typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value) ? value : null;
  } catch { return null; }
}

export function matchesSession(token: string): boolean {
  try {
    const auth = useAuthStore.getState();
    return auth.isAuthenticated && auth.token === token && localStorage.getItem(authTokenKey) === token;
  } catch { return false; }
}

export function taskDraftKey(owner: DraftOwner | null, taskId: string, kind: TaskDraftKind): string | null {
  if (!owner || !matchesSession(owner.token)) return null;
  return "cp_task_v2:" + encodeURIComponent(owner.id) + ":" + encodeURIComponent(taskId) + ":" + kind;
}

export function useTaskDraftIdentity() {
  // PlatformLayout mounts children only after auth hydration.
  const token = useAuthStore(state => state.token);
  const authenticated = useAuthStore(state => state.isAuthenticated);
  const [identity, setIdentity] = useState<Identity | null>(null);
  useEffect(() => {
    if (!authenticated || !token) return;
    let active = true;
    let revoked = false;
    const changed = () => { revoked = true; if (active) setIdentity({ token, state: "changed", owner: null }); };
    const transient = () => { if (active && !revoked) setIdentity({ token, state: "transient", owner: null }); };
    const onStorage = (event: StorageEvent) => {
      if ((event.key === authTokenKey || event.key === null) && !matchesSession(token)) changed();
    };
    window.addEventListener("storage", onStorage);
    const subject = tokenSubject(token);
    if (!matchesSession(token)) changed();
    else if (!subject || isTaskOffline()) transient();
    else {
      // Only consume the identity field from the existing authenticated endpoint.
      api.getProfile().then(profile => {
        if (!active || revoked) return;
        if (!matchesSession(token)) { changed(); return; }
        if (profile.user_id !== subject) { changed(); return; }
        setIdentity({ token, state: "verified", owner: { id: subject, token } });
      }).catch(() => {
        if (matchesSession(token)) transient(); else changed();
      });
    }
    return () => { active = false; window.removeEventListener("storage", onStorage); };
  }, [authenticated, token]);
  if (!authenticated || !token || identity?.token !== token) return null;
  return identity;
}
