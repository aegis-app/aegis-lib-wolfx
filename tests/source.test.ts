// ==========================================
// 🧪 テスト: Wolfx HTTP フォールバック (fetch の差し替え)
// ==========================================
// 📌 グローバル fetch をスタブして、取得→変換の配線と、HTTP
// 経路の null の作法 (訓練報は例外でなく null) を固定する。
// リトライの待機 (1秒→3秒) を伴う経路はテスト対象にしない
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { HttpError, fetchWolfxEew } from "../src/source.js";
import { parseP2pTime } from "../src/p2p-time.js";

function fixture(name: string): Record<string, unknown> {
  return JSON.parse(
    readFileSync(new URL(`../../tests/fixtures/wolfx/${name}`, import.meta.url), "utf-8"),
  ) as Record<string, unknown>;
}

const NOW = parseP2pTime("2026/11/19 02:24:00")!;

function stubFetch(t: { after: (fn: () => void) => void }, handler: (url: string) => unknown) {
  const original = globalThis.fetch;
  const calls: string[] = [];
  globalThis.fetch = (async (url: unknown) => {
    calls.push(String(url));
    return handler(String(url));
  }) as typeof fetch;
  t.after(() => {
    globalThis.fetch = original;
  });
  return calls;
}

test("Wolfx HTTP: 取得した jma_eew が変換されて返る", async (t) => {
  const calls = stubFetch(t, () => ({
    ok: true,
    status: 200,
    json: async () => fixture("wolfx-eew-kumamoto.json"),
  }));
  const eew = await fetchWolfxEew({ now: NOW });
  assert.ok(eew);
  assert.equal(eew.baseKey, "eew-id:20261119022225");
  assert.equal(calls.length, 1);
  assert.ok(calls[0].endsWith("jma_eew.json"));
});

test("Wolfx HTTP: 訓練報は例外でなく null (定常状態として扱う)", async (t) => {
  stubFetch(t, () => ({
    ok: true,
    status: 200,
    json: async () => ({ ...fixture("wolfx-eew-kumamoto.json"), isTraining: true }),
  }));
  assert.equal(await fetchWolfxEew({ now: NOW }), null);
});

test("Wolfx HTTP: 4xx はリトライせず即失敗する", async (t) => {
  const calls = stubFetch(t, () => ({
    ok: false,
    status: 404,
    json: async () => ({}),
  }));
  await assert.rejects(
    () => fetchWolfxEew({ now: NOW }),
    (err: unknown) => err instanceof HttpError && err.status === 404,
  );
  assert.equal(calls.length, 1);
});
