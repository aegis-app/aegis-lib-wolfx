// ==========================================
// 🚨 緊急地震速報 (EEW) のイベント型
// ==========================================
// 📌 ハブの types.ts から分離。EEW は P2P 556 / DMDSS / Wolfx の
// 3経路が同じ形を出すため、本ファイルの形は経路パッケージ間で
// 一字一句そろえる (同一視は baseKey で行い、形が食い違うと
// ストア統合が崩れる)。封筒 (A2sEventBase) は aegis-lib-core が正
import type { A2sEventBase } from "aegis-lib-core";

// ------------------------------------------
// 📌 すべての EEW 電文は「予報」であり、そのうち警報基準を満たしたものが
// 「警報」でもある二層モデル (isWarn)。P2P 556 由来は常に警報 (isWarn=true)、
// Wolfx 由来は isWarn フラグに従う。
// 同一視キー: JMA のイベント ID が取れる場合は baseKey = "eew-id:<eventId>"
// とし、無い場合のみ "eew-<発生時刻>@<緯度1桁>,<経度1桁>" (座標が無ければ
// 震源名) へフォールバックする。key は取消時に "-cancel" を付けた形を
// 保持し、ストア上の同一性は baseKey で見る
export interface EewEvent extends A2sEventBase {
  kind: "eew";
  // 🌍 イベント同一性キー (取消でも変わらない)
  baseKey: string;
  // 🕐 発表時刻 (P2P 表記)。announcedTime と同値の従来フィールドで、
  // 互換のために残す (判断記録 25)。区別が要る消費側は明示ペア
  // (originTime / announcedTime) を使うこと
  time: string;
  // 🕐 発表時刻 (P2P 表記)。地震と同じ明示ペアにそろえたもので、
  // time と常に同値 (判断記録 25)
  announcedTime: string;
  // 🕐 発生時刻 (P2P 表記)
  originTime: string;
  cancel: boolean;
  // ⚠️ 警報かどうか
  isWarn: boolean;
  // 📌 最終報かどうか (Wolfx の isFinal)。P2P 556 には概念が無いため常に
  // false。ストアでは終端の事実として粘着保持する
  isFinal: boolean;
  // 📌 報番号 (Wolfx Serial / P2P 556 issue.serial)。取れない場合は null
  serial: number | null;
  // 📌 イベント ID (Wolfx EventID / P2P 556 issue.eventId)。取れない場合は null
  eventId: string | null;
  // 🌍 仮定震源要素かどうか
  isAssumption: boolean;
  hypocenter: string;
  // 📳 推定最大震度コード。-1 は不明
  estScale: number;
  estMagnitude: number | null;
  // 🔁 対象の都道府県 (重複なし、最大6件)
  prefs: string[];
  lat: number | null;
  lon: number | null;
  depthKm: number | null;
  // 🕐 都道府県ごとの主要動到達予想時刻 (発表値、あれば)
  areaArrivals: { pref: string; arrivalTime: string }[];
  // 📳 細分区域ごとの予想震度 (scale は下限値。P2P 556 の scaleFrom)。
  // scaleTo は上限値で、99 は「〜程度以上」(下限のみ判明)。P2P 556 由来
  // のみが持ち、上限の概念が無い経路では null。ストアの統合では prefs /
  // areaArrivals とともに「空でない側を優先」して補完する。
  // lgFrom / lgTo は区域ごとの予想長周期地震動階級 (ForecastLgInt の
  // From / To、1〜4 の素の整数) で、DMDSS (VXSE43 / VXSE45) 由来の
  // 区域だけが持つ。概念が無い経路・区域では欠落または null
  areaScales: {
    pref: string;
    name: string;
    scale: number;
    scaleTo: number | null;
    lgFrom?: number | null;
    lgTo?: number | null;
  }[];
  // 📳 予想長周期地震動階級のイベント最大 (Intensity/Forecast 直下の
  // ForecastLgInt の From / To、1〜4 の素の整数。震度階級表ではなく
  // 素の整数として読む)。DMDSS 経路だけが持ち、他経路では欠落
  // (undefined = 未知) する。ストア統合では粘着保持する
  lgForecast?: { from: number; to: number | null } | null;
}

export type EewDraft = Omit<EewEvent, "id" | "source" | "sources" | "receivedAt" | "updatedAt">;
