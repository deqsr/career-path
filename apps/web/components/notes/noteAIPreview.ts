"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { isCurrentAuthSession, useAuthStore, useMentorStore } from "@/lib/store";
import type { RetentionAIConnection } from "@/lib/types";
import { isNotesOffline } from "./connection";

export type NoteAIPreview = { preview_digest: string };

type PreviewState<T> = { context: object; preview: T };

export function useNoteAIPreview<T extends NoteAIPreview>(
  open: boolean,
  scopeKey: string,
  requestPreview: () => Promise<T>,
  validatePreview: (preview: T) => boolean,
) {
  const mentor = useMentorStore();
  const authToken = useAuthStore(state => state.token);
  const authenticated = useAuthStore(state => state.isAuthenticated);
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const fallback = mentor.fallbacks.split(",").map(value => value.trim()).filter(Boolean).slice(0, 1);
  let destination = "";
  try {
    const endpoint = new URL(mentor.apiBaseUrl);
    if (endpoint.protocol === "https:" || endpoint.protocol === "http:") destination = endpoint.host;
  } catch { /* invalid settings */ }
  const configured = Boolean(mentor.apiKey.trim() && mentor.model.trim() && destination);
  // Identity changes with any consent input; keep credentials out of the identity object.
  const context = useMemo(() => ({
    open, scopeKey, sessionEpoch, authenticated,
    hasToken: Boolean(authToken),
    connectionConfigured: Boolean(mentor.apiBaseUrl && mentor.model && mentor.apiKey),
    hasFallbacks: Boolean(mentor.fallbacks),
  }), [
    open, scopeKey, sessionEpoch, authToken, authenticated,
    mentor.apiBaseUrl, mentor.model, mentor.apiKey, mentor.fallbacks,
  ]);
  const currentContext = useRef<object | null>(null);
  const previewLock = useRef<object | null>(null);
  const consentRef = useRef<PreviewState<T> | null>(null);
  const [result, setResult] = useState<PreviewState<T> | null>(null);
  const [consented, setConsented] = useState<PreviewState<T> | null>(null);
  const [pending, setPending] = useState<object | null>(null);
  const [failed, setFailed] = useState<object | null>(null);
  const preview = result?.context === context ? result : null;

  useLayoutEffect(() => {
    currentContext.current = context;
    consentRef.current = null;
    setResult(null);
    setConsented(null);
    setPending(null);
    setFailed(null);
    const revokePreview = () => {
      previewLock.current = null;
      consentRef.current = null;
      setResult(null);
      setConsented(null);
      setPending(null);
      setFailed(null);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== "career-path-auth-token" && event.key !== null) return;
      try {
        if (localStorage.getItem("career-path-auth-token") === authToken) return;
      } catch { /* revoke below */ }
      currentContext.current = null;
      revokePreview();
    };
    const onOffline = () => revokePreview();
    window.addEventListener("storage", onStorage);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("offline", onOffline);
      if (currentContext.current === context) currentContext.current = null;
      previewLock.current = null;
      consentRef.current = null;
    };
  }, [context, authToken]);

  const isCurrent = () => {
    const auth = useAuthStore.getState();
    const settings = useMentorStore.getState();
    try {
      if (localStorage.getItem("career-path-auth-token") !== authToken) return false;
    } catch { return false; }
    return isCurrentAuthSession(sessionEpoch) && open && Boolean(scopeKey) && currentContext.current === context &&
      auth.isAuthenticated && auth.token === authToken && Boolean(authToken) &&
      settings.apiBaseUrl === mentor.apiBaseUrl && settings.model === mentor.model &&
      settings.apiKey === mentor.apiKey && settings.fallbacks === mentor.fallbacks;
  };

  const clearConsent = () => {
    consentRef.current = null;
    setConsented(null);
  };

  const prepare = async () => {
    if (!isCurrent() || !configured || isNotesOffline() || previewLock.current) return;
    const request = {};
    previewLock.current = request;
    clearConsent();
    setResult(null);
    setFailed(null);
    setPending(context);
    try {
      const next = await requestPreview();
      if (!isCurrent() || isNotesOffline() || previewLock.current !== request) return;
      if (typeof next.preview_digest !== "string" || !/^[0-9a-f]{64}$/.test(next.preview_digest) || !validatePreview(next)) {
        throw new Error("Invalid preview");
      }
      setResult({ context, preview: next });
    } catch {
      if (isCurrent() && previewLock.current === request) setFailed(context);
    } finally {
      if (previewLock.current === request) {
        previewLock.current = null;
        if (isCurrent()) setPending(null);
      }
    }
  };

  const check = (checked: boolean) => {
    if (!checked || !preview || !isCurrent() || isNotesOffline()) {
      clearConsent();
      return;
    }
    consentRef.current = preview;
    setConsented(preview);
  };

  const takeConsent = (): { preview_digest: string; consent: true; ai_connection: RetentionAIConnection } | null => {
    if (!configured || !isCurrent() || isNotesOffline() || !preview ||
        consentRef.current !== preview || previewLock.current) return null;
    // Consume consent before the asynchronous provider call. Every retry needs a
    // fresh provider-free preview and a new explicit confirmation.
    clearConsent();
    setResult(null);
    return {
      preview_digest: preview.preview.preview_digest,
      consent: true,
      ai_connection: {
        api_base_url: mentor.apiBaseUrl, model: mentor.model, api_key: mentor.apiKey,
        fallback_models: fallback,
      },
    };
  };

  return {
    preview: preview?.preview ?? null,
    previewLoading: pending === context,
    previewFailed: failed === context,
    previewAvailable: open && Boolean(scopeKey) && configured && authenticated,
    consent: consented === preview && preview !== null,
    prepare, check, takeConsent, isCurrent,
    model: mentor.model,
    fallbackModel: fallback[0],
    destination,
  };
}
