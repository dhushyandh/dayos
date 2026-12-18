const mockStore = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (k: string) => mockStore.get(k),
  setItemAsync: async (k: string, v: string) => mockStore.set(k, v),
  deleteItemAsync: async (k: string) => mockStore.delete(k),
}));
jest.mock("expo-crypto", () => ({}));
const original = global.fetch;
const oldURL = process.env.EXPO_PUBLIC_WRITE_URL;
process.env.EXPO_PUBLIC_WRITE_URL =
  "https://dayos-write-assist.vercel.app/api/write";
const api = jest.requireActual<typeof import("../src/core/aiSession")>(
  "../src/core/aiSession",
);
const key = "dayos.write-access";
const token = (c: string) => "a".repeat(43) + "." + c.repeat(43);
const old = {
  access: token("b"),
  refresh: token("c"),
  expires: 1,
  until: Date.now() + 900000,
};
const next = {
  ...old,
  access: token("d"),
  refresh: token("e"),
  expires: old.until,
};
const post = jest.fn();
beforeEach(() => {
  mockStore.clear();
  mockStore.set(key, JSON.stringify(old));
  global.fetch = post.mockReset();
});
afterAll(() => {
  global.fetch = original;
  if (oldURL === undefined) delete process.env.EXPO_PUBLIC_WRITE_URL;
  else process.env.EXPO_PUBLIC_WRITE_URL = oldURL;
});
test("concurrent writes refresh once and a stale rejection cannot erase the new session", async () => {
  post.mockResolvedValue({ ok: true, json: async () => next });
  expect(await Promise.all([api.access(), api.access()])).toEqual([
    next.access,
    next.access,
  ]);
  await api.invalidate(old.access);
  expect(await api.access()).toBe(next.access);
  expect(post).toHaveBeenCalledTimes(1);
});
test("offline refresh keeps authorization, revocation clears it", async () => {
  post
    .mockRejectedValueOnce(Error("Offline"))
    .mockResolvedValueOnce({ status: 401 });
  await expect(api.access()).rejects.toThrow();
  expect(await api.signedIn()).toBe(true);
  expect(await api.access()).toBeNull();
  expect(await api.signedIn()).toBe(false);
});
test("logout removes local credentials even when the server is unreachable", async () => {
  post.mockRejectedValueOnce(Error("Offline"));
  await expect(api.logout()).rejects.toThrow();
  expect(await api.signedIn()).toBe(false);
});
test("legacy codes, expired sessions and unrequested callbacks never leave the device", async () => {
  for (const raw of ["x".repeat(64), JSON.stringify({ ...old, until: 2 })]) {
    mockStore.set(key, raw);
    expect(await api.access()).toBeNull();
  }
  expect(await api.finishLogin("a".repeat(43))).toBe(false);
  expect(post).not.toHaveBeenCalled();
});
test.each([true, false])(
  "only a welcome login delivers prefill once after a cold return (welcome %s)",
  async (setup) => {
    const profile = { name: "Test", email: "test@example.org" };
    mockStore.set(
      "dayos.ai.pending",
      JSON.stringify({
        setup,
        proof: "e".repeat(64),
        until: Date.now() + 60000,
      }),
    );
    post.mockResolvedValue({
      ok: true,
      json: async () => ({ ...next, profile }),
    });
    expect(await api.finishLogin("t".repeat(43))).toBe(true);
    expect(await api.finishLogin("t".repeat(43))).toBe(false);
    expect(JSON.parse(mockStore.get(key)!)).toEqual(next);
    const fn = jest.fn();
    api.onWelcomeLogin(fn)();
    api.onWelcomeLogin(fn)();
    expect(fn).toHaveBeenCalledTimes(setup ? 1 : 0);
    if (setup) expect(fn).toHaveBeenCalledWith(profile);
  },
);
