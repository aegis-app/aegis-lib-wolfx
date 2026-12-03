// ==========================================
// 🚨 Wolfx Open API の取り込み (EEW の HTTP フォールバック)
// ==========================================
// 📌 Wolfx `jma_eew` は緊急地震速報（予報）の再配信で、WebSocket 経路
// (ws.ts) が本線。こちらは WS 切断中のみハブが使う HTTP
// フォールバックで、変換は convert.ts を WS 経路と共用する。
// API: https://api.wolfx.jp/jma_eew.json (最新1件のみ)
// 📌 ハブの sources/wolfx.ts から分離。リトライつき取得はハブでは
// P2P 経路 (sources/p2p.ts) と共用していたが、正の置き場は
// aegis-lib-p2p (Stage 4) のため、本パッケージでは同じ作法の
// 複製を内部に持つ (作法を変えるときは両方をそろえること)
import { USER_AGENT, sleepMs } from "aegis-lib-core";
import { parseWolfxEew, type WolfxParseOptions } from "./convert.js";
import type { EewDraft } from "./types.js";

// 🌐 Wolfx EEW (HTTP) の URL
export const WOLFX_EEW_URL = "https://api.wolfx.jp/jma_eew.json";

// ------------------------------------------
// 🔄 取得 (リトライつき)
// ------------------------------------------
// ⏳ リトライ規則は P2P 経路と同一 (Aegis Discord Bot の
// fetchHistory (v1.5.2) と同じ): ネットワークエラーと HTTP 5xx
// のみ最大3回 (初回+リトライ2回、待機 1秒→3秒)、4xx は即失敗
export interface WolfxFetchOptions {
  // ⏳ リトライ間隔 (ms)。要素数が試行回数-1 になる
  delaysMs?: number[];
  // ⏱️ 1回あたりのタイムアウト (ms)
  timeoutMs?: number;
}

// 🔍 HTTP ステータス由来の失敗。4xx か 5xx かでリトライ可否を判定するために使う
export class HttpError extends Error {
  constructor(
    // 🔢 HTTP ステータスコード
    readonly status: number,
    // 🌐 失敗した URL
    readonly url: string,
  ) {
    super(`HTTP ${status} (${url})`);
  }
}

// 🔄 リトライつきで JSON を取得する (P2P 経路の fetchJsonWithRetry と同じ作法)
export async function fetchJsonWithRetry(
  url: string,
  options: WolfxFetchOptions = {},
): Promise<unknown> {
  const delays = options.delaysMs ?? [1000, 3000];
  const timeoutMs = options.timeoutMs ?? 15000;
  let lastError: unknown;
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return res.json();
      throw new HttpError(res.status, url);
    } catch (err) {
      // ⏳ 4xx は即失敗。それ以外 (ネットワークエラー・5xx) はリトライする
      if (err instanceof HttpError && err.status < 500) throw err;
      lastError = err;
    }
    if (attempt < delays.length) await sleepMs(delays[attempt]);
  }
  throw lastError;
}

// 🔄 jma_eew.json の生 JSON を取得する。リトライ作法は P2P と同じだが、
// タイムアウトは補完経路のため短めの10秒にする (Bot と同じ)
export async function fetchWolfxEewJson(): Promise<unknown> {
  return fetchJsonWithRetry(WOLFX_EEW_URL, { timeoutMs: 10000 });
}

// 🔄 Wolfx から最新の EEW を取得する。訓練・鮮度切れ等で使えない場合は
// null を返し、取得自体が失敗した場合は例外を投げる。
// 📌 HTTP 経路の null は「現在 EEW が無い」という定常状態そのもので、
// 形式異常と区別できない。そのため WS 経路 (メッセージが EEW の存在を
// 主張する) と違い、ここでは理由をログに残さない (判断記録 37)
export async function fetchWolfxEew(options: WolfxParseOptions = {}): Promise<EewDraft | null> {
  return parseWolfxEew(await fetchWolfxEewJson(), options);
}
