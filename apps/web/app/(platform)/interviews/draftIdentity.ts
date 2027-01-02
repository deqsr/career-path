"use client";

import { useEffect, useState } from "react";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isInterviewOffline } from "./connection";

type Identity = { epoch: number; state: "verified" | "transient" | "changed"; ownerId: string | null };
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

function subjectOf(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const decoded: unknown = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")));
    const sub = (decoded as { sub?: unknown } | null)?.sub;
    return typeof sub === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(sub) ? sub : null;
  } catch { return null; }
}

export function interviewDraftKey(ownerId: string | null, epoch: number): string | null {
  return ownerId && isCurrentAuthSession(epoch) ? "career-path:interviews:v2:tab-drafts:" + encodeURIComponent(ownerId) : null;
}

export function useInterviewDraftIdentity(): Identity | null {
  const token = useAuthStore(state => state.token);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [identity, setIdentity] = useState<Identity | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const controller = new AbortController();
    const update = (state: Identity["state"], ownerId: string | null = null) => {
      if (active) setIdentity({ epoch, state, ownerId });
    };
    const valid = () => isCurrentAuthSession(epoch);
    const subject = subjectOf(token);
    if (!valid()) update("changed");
    // Explicit demo and unconfirmed/offline identity remain transient only.
    else if (!subject || isInterviewOffline()) update("transient");
    else {
      // Strict #215 confirms the stable owner before any tab storage read.
      // Deliberately bypass the shared 401 handler to avoid sign-out on
      // unsupported/older API versions.
      fetch(apiUrl + "/api/v1/auth/me", {
        method: "GET", headers: { Authorization: "Bearer " + token },
        cache: "no-store", signal: controller.signal,
      }).then(async response => {
        if (!active) return;
        if (!valid() || response.status === 401) { update("changed"); return; }
        if (!response.ok) { update("transient"); return; }
        const body: unknown = await response.json();
        if (!active) return;
        if (!valid() || (body as { user_id?: unknown } | null)?.user_id !== subject) { update("changed"); return; }
        update("verified", subject);
      }).catch(() => { if (active) update(valid() ? "transient" : "changed"); });
    }
    return () => { active = false; controller.abort(); };
  }, [epoch, token]);
  return token && identity?.epoch === epoch && isCurrentAuthSession(epoch) ? identity : null;
}
