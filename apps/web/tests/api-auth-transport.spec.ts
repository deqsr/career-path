import { expect, test } from "@playwright/test";
import { api } from "../lib/api";
import { useAuthStore } from "../lib/store";

const browserGlobals = ["window", "localStorage"] as const;
let originals: Map<string, PropertyDescriptor | undefined>;
let originalFetch: typeof fetch;
let calls: { path: string; method: string; authorization: string | null }[];
let values: Map<string, string>;

function respond(status: number, body: object) {
  globalThis.fetch = async (input, init) => {
    calls.push({ path: String(input), method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("Authorization") });
    return Response.json(body, { status });
  };
}

test.beforeEach(() => {
  originals = new Map(browserGlobals.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  originalFetch = globalThis.fetch;
  calls = [];
  values = new Map();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  useAuthStore.getState().clearAuth();
});

test.afterEach(() => {
  useAuthStore.getState().clearAuth();
  globalThis.fetch = originalFetch;
  for (const name of browserGlobals) {
    const descriptor = originals.get(name);
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else Reflect.deleteProperty(globalThis, name);
  }
});

test("protected mutation gets exactly one authenticated request, then requires sign-in", async () => {
  useAuthStore.getState().setAuth("fixture-token", "fixture@example.invalid");
  respond(401, { detail: "not authorized" });
  await expect(api.startRetentionSession(600)).rejects.toMatchObject({ status: 401, code: "session_expired" });
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ method: "POST", authorization: "Bearer fixture-token" });
  expect(useAuthStore.getState().isAuthenticated).toBe(false);
  await expect(api.startRetentionSession(600)).rejects.toMatchObject({ status: 401, code: "auth_required" });
  await expect(api.retentionHome()).rejects.toMatchObject({ status: 401, code: "auth_required" });
  expect(calls).toHaveLength(1);
});

test("explicit login/restore remains tokenless and a failed login does not clear an existing token", async () => {
  useAuthStore.getState().setAuth("fixture-existing", "fixture@example.invalid");
  respond(401, { detail: "invalid credentials" });
  await expect(api.login("fixture@example.invalid", "fake-password")).rejects.toMatchObject({
    status: 401, message: "invalid credentials",
  });
  expect(calls[0].authorization).toBeNull();
  expect(useAuthStore.getState().token).toBe("fixture-existing");
  respond(200, { access_token: "fixture-new" });
  expect(await api.restoreDevSession()).toEqual({ access_token: "fixture-new" });
  expect(calls[1].authorization).toBeNull();
});

test("late unauthorized response cannot clear a newly signed-in account", async () => {
  useAuthStore.getState().setAuth("fixture-old", "old@example.invalid");
  let finish!: (response: Response) => void;
  globalThis.fetch = async (_input, init) => {
    calls.push({ path: "fixture", method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("Authorization") });
    return new Promise<Response>(resolve => { finish = resolve; });
  };
  const request = api.retentionHome();
  useAuthStore.getState().setAuth("fixture-new", "new@example.invalid");
  finish(Response.json({ detail: "not authorized" }, { status: 401 }));
  await expect(request).rejects.toMatchObject({ status: 401, code: "auth_context_changed" });
  expect(calls).toHaveLength(1);
  expect(useAuthStore.getState().token).toBe("fixture-new");
});


test("storage and memory mismatch fails before protected fetch", async () => {
  useAuthStore.getState().setAuth("fixture-memory", "fixture@example.invalid");
  values.set("career-path-auth-token", "fixture-other");
  respond(200, {});
  await expect(api.retentionHome()).rejects.toMatchObject({ code: "auth_context_changed", status: 401 });
  expect(calls).toHaveLength(0);
});

test("successful prior-account response is discarded without replay", async () => {
  useAuthStore.getState().setAuth("fixture-old", "old@example.invalid");
  let finish!: (response: Response) => void;
  globalThis.fetch = async (_input, init) => {
    calls.push({ path: "fixture", method: init?.method ?? "GET",
      authorization: new Headers(init?.headers).get("Authorization") });
    return new Promise<Response>(resolve => { finish = resolve; });
  };
  const request = api.retentionHome();
  useAuthStore.getState().setAuth("fixture-new", "new@example.invalid");
  finish(Response.json({ private_fixture: true }));
  await expect(request).rejects.toMatchObject({ code: "auth_context_changed", status: 401 });
  expect(calls).toHaveLength(1);
});

test("account change during JSON parsing discards that result, even after the same token is restored", async () => {
  useAuthStore.getState().setAuth("fixture-original", "fixture@example.invalid");
  let finish!: (data: object) => void;
  let started!: () => void;
  const parsing = new Promise<void>(resolve => { started = resolve; });
  globalThis.fetch = async () => {
    const response = new Response("{}", { status: 200 });
    response.json = () => {
      started();
      return new Promise(resolve => { finish = resolve; });
    };
    return response;
  };
  const request = api.retentionHome();
  await parsing;
  useAuthStore.getState().clearAuth();
  useAuthStore.getState().setAuth("fixture-original", "fixture@example.invalid");
  finish({ private_fixture: true });
  await expect(request).rejects.toMatchObject({ code: "auth_context_changed", status: 401 });
});
