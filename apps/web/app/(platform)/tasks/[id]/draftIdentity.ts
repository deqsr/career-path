"use client";

import { useEffect, useState } from "react";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isTaskOffline } from "@/components/tasks/connection";

export type TaskDraftKind = "code" | "starter" | "failed" | "criteria" | "revealed";
export type DraftOwner = { id: string; token: string; epoch: number };
type Identity = { token: string; epoch: number; state: "verified" | "transient" | "changed"; owner: DraftOwner | null };
const authTokenKey = "career-path-auth-token";
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

// A JWT claim alone is not authentication. Match the server's strict identity response
// instead, never the locally stored email or an unverified demo alias.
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

export function matchesSession(token: string, epoch: number): boolean {
  return isCurrentAuthSession(epoch) && useAuthStore.getState().token === token;
}

export function taskDraftKey(owner: DraftOwner | null, taskId: string, kind: TaskDraftKind): string | null {
  if (!owner || !matchesSession(owner.token, owner.epoch)) return null;
  return "cp_task_v2:" + encodeURIComponent(owner.id) + ":" + encodeURIComponent(taskId) + ":" + kind;
}

export function useTaskDraftIdentity() {
  // PlatformLayout mounts children only after auth hydration.
  const token = useAuthStore(state => state.token);
  const authenticated = useAuthStore(state => state.isAuthenticated);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [identity, setIdentity] = useState<Identity | null>(null);
  useEffect(() => {
    if (!authenticated || !token) return;
    let active = true;
    let revoked = false;
    const controller = new AbortController();
    const changed = () => { revoked = true; if (active) setIdentity({ token, epoch, state: "changed", owner: null }); };
    const transient = () => { if (active && !revoked) setIdentity({ token, epoch, state: "transient", owner: null }); };
    const onStorage = (event: StorageEvent) => {
      if ((event.key === authTokenKey || event.key === "career-path-auth-email" || event.key === null) && !matchesSession(token, epoch)) changed();
    };
    window.addEventListener("storage", onStorage);
    const subject = tokenSubject(token);
    if (!matchesSession(token, epoch)) changed();
    else if (!subject || isTaskOffline()) transient();
    else {
      // #215 is a strict, read-only identity endpoint. Do not use /profile
      // (older versions can seed reports) or the shared 401 retry path.
      fetch(apiUrl + "/api/v1/auth/me", {
        method: "GET", headers: { Authorization: "Bearer " + token },
        cache: "no-store", signal: controller.signal,
      }).then(async response => {
        if (!active || revoked) return;
        if (!matchesSession(token, epoch) || response.status === 401) { changed(); return; }
        if (!response.ok) { transient(); return; }
        const identity: unknown = await response.json();
        if (!active || revoked) return;
        if (!matchesSession(token, epoch) || (identity as { user_id?: unknown } | null)?.user_id !== subject) { changed(); return; }
        setIdentity({ token, epoch, state: "verified", owner: { id: subject, token, epoch } });
      }).catch(() => {
        if (!active || revoked) return;
        if (matchesSession(token, epoch)) transient(); else changed();
      });
    }
    return () => { active = false; controller.abort(); window.removeEventListener("storage", onStorage); };
  }, [authenticated, token, epoch]);
  if (!authenticated || !token || identity?.token !== token || identity?.epoch !== epoch || !matchesSession(token, epoch)) return null;
  return identity;
}
