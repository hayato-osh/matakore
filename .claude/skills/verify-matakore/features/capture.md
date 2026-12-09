# Capture

The user reads a JAN on the shelf. An unknown JAN opens the register screen. A known JAN opens the verdict screen directly. Registering can also record a purchase, and the verdict screen's `買った` records another one.

## Sub-features

- `capture-invalid` rejects a JAN with a wrong check digit and stays on the scan screen.
- `capture-register` opens `新しい商品` for an unknown JAN, runs `/api/resolve`, and saves the product.
- `capture-buy` records purchases through `登録して購入を記録` and `買った`.
- `capture-known` opens the verdict screen for a JAN that is already saved, with no register step.

## How to get to it (user POV)

- On the `スキャン` tab, scan with the camera. This skill does not cover the camera path.
- On the `スキャン` tab, type the JAN into `読めないときは手入力` and press `開く` or Enter.
- On the verdict screen of an unregistered product, press `この商品を登録`.

## Driving it with verify.mjs

Preconditions: the instance is up, and the JAN comes from `uniqueJan()`.

- **Invalid JAN.** Fill the manual field with the JAN after changing its last digit, then press `開く`. The text `チェックディジットが一致する必要があります` appears.
- **Register.** Fill the manual field with the JAN and press `開く`. The `新しい商品` heading appears. Wait until `商品名を探しています…` disappears.
- **Save.** Fill `商品名` and press `登録して購入を記録`. The heading shows the name, `1 回購入` appears, and the seal is labelled `未評価`.
- **Buy again.** Press `買った`. The texts `購入を記録しました（2回目）` and `2 回購入` appear. `idb('purchases')` has two rows for the JAN.
- **Known JAN.** Press the `スキャン` tab, enter the same JAN, and press `開く`. The verdict heading appears without the register screen.

## Gotchas

- With no Yahoo or Rakuten key, the lookup note reads `取得に失敗しました（request failed）` for an unknown JAN. Open Food Facts answers HTTP 404, and `fetchJson` treats that as an error, not as "not found". Do not assert on the lookup note's wording until this is fixed.
- `商品名` autofocuses. Typing a brand prefix such as `ハウス` moves it into `メーカー` at save time.
- The tab bar labels the queue button `未評価 <n>` when items are pending. Select it with `/^未評価/`.
