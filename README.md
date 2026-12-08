# aegis-lib-wolfx

緊急地震速報 (予報) の Wolfx 経路の取り込みライブラリ。
Aegis ハブ (aegis-alert-system) の `src/sources/wolfx.ts` /
`src/sources/wolfx-ws.ts` / `src/convert/wolfx.ts` から分離した
経路ライブラリ (EEW の3経路のうち Wolfx 分)。

- 変換 (`convert`): Wolfx `jma_eew` JSON を EEW 下書き (EewDraft)
  へ変換する。同一視キー (baseKey) は P2P 556 の変換と完全に一致
  させ、同じ EEW が経路によらず同一視されるようにしている。
  訓練報・発表から5分を過ぎた報は使わない。`wolfxEewNullReason`
  が null の理由 (訓練 / 古い報 / 形式異常) を切り分ける (判断記録 37)
- HTTP 取得 (`source`): `fetchWolfxEew()` が最新1件を取得して
  変換する (WS 切断時のフォールバック)。null は「現在 EEW が
  無い」定常状態として扱い、取得自体の失敗は例外を投げる
- WebSocket (`ws`): `WolfxWsClient` が `wss://ws-api.wolfx.jp/jma_eew`
  へ常時接続し、jma_eew をプッシュ受信する。再接続 (5秒→10秒→
  30秒→60秒) と死活監視 (無音180秒で強制再接続) つき。無ドラフトは
  理由を切り分けてログへ残す (訓練・古い報は INFO、形式異常は WARN)
- 型 (`types`): `EewEvent` / `EewDraft` (EEW の形は経路パッケージ
  間で共通。封筒 `A2sEventBase` は aegis-lib-core が正)

依存: `aegis-lib-core` (数値解釈・同一視キー規則・User-Agent)

Python 版: 兄弟リポジトリ `aegis-lib-wolfx-py` (同じフィクスチャを
契約として、出力の一致を契約テストで固定している。二言語方針は
`https://github.com/aegis-app/aegis-lib-core/blob/main/SPLIT-PLAN.md` 参照)

## 使い方

```ts
import { WolfxWsClient } from "aegis-lib-wolfx";

const client = new WolfxWsClient({
  onEew: (eew) => console.log(eew.hypocenter, eew.estScale, eew.isWarn),
});
client.start();
```

```python
# Python 版 (aegis-lib-wolfx-py)。変換だけを使う場合
import json
from aegis_lib_wolfx import parse_wolfx_eew

draft = parse_wolfx_eew(json.load(open("jma_eew.json")))
if draft is not None:
    print(draft.hypocenter, draft.est_scale, draft.is_warn)
```

## テスト

```sh
npm test   # tsc ビルド + node --test (14件、実フィクスチャ使用)
```
