import { expect, test } from "@playwright/test";
import { api } from "../lib/api";
import { useAuthStore } from "../lib/store";

test("revision-bound recall writes send the displayed source and never replay 409", async () => {
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const originalFetch = globalThis.fetch;
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  const calls: { path: string; method: string; body: unknown }[] = [];
  const source = "a".repeat(64);
  const rubric = [{ criterion_id: "core", description: "A synthetic criterion" }];
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
    useAuthStore.getState().setAuth("fixture-token", "fixture@example.invalid");
    globalThis.fetch = async (input, init) => {
      const url = new URL(String(input));
      calls.push({ path: url.pathname, method: init?.method ?? "GET", body: JSON.parse(String(init?.body)) });
      return Response.json({ detail: { code: "source_changed" } }, { status: 409 });
    };
    await expect(api.createNoteRecallDraft("note", "Question", "Answer", rubric, source))
      .rejects.toMatchObject({ status: 409, code: "source_changed" });
    await expect(api.editNoteRecallDraft("draft", "Question", "Answer", rubric, source))
      .rejects.toMatchObject({ status: 409, code: "source_changed" });
    await expect(api.publishNoteRecallDraft("draft", source))
      .rejects.toMatchObject({ status: 409, code: "source_changed" });
    expect(calls).toEqual([
      { path: "/api/v1/notes/note/recall-drafts/manual", method: "POST", body: { prompt: "Question", reference: "Answer", rubric, source_revision: source } },
      { path: "/api/v1/notes/recall-drafts/draft", method: "PUT", body: { prompt: "Question", reference: "Answer", rubric, source_revision: source } },
      { path: "/api/v1/notes/recall-drafts/draft/publish", method: "POST", body: { source_revision: source } },
    ]);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  } finally {
    useAuthStore.getState().clearAuth();
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow); else Reflect.deleteProperty(globalThis, "window");
    if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage); else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
