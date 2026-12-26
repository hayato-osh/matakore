# matakore verification map

This directory lists matakore's user-facing behaviors and the recipe that proves each one. Read the index first. Then follow the matching feature file and its journey in `../journeys/`.

## Baseline preconditions

- `node $V up` started the instance, and `node $V doctor` prints only `ok` lines. `$V` is `.claude/skills/verify-matakore/scripts/verify.mjs`.
- Each `run` starts with an empty IndexedDB. D1 keeps the rows from earlier runs until `down`.
- `DEV_NO_AUTH=1` is set, so `/api` accepts requests without Cloudflare Access. The Access login path is not verified locally.

## Driving conventions

- Enter a JAN through the manual field. Its label is `読めないときは手入力` and its button is `開く`. Headless Chrome has no camera.
- Move between tabs with the tab bar buttons: `スキャン`, `未評価`, `一覧`, `設定`. Each screen has an `h1` heading.
- Use `uniqueJan()` for every product a journey creates. Assert by that JAN, not by row counts.
- Select elements by role, label and visible text. CSS-module class names are hashed.

## Proof and skip reporting

- Each feature needs a screenshot of the user action and the resulting state, plus a second view of the saved data: `idb()` for local data, `/api/backup` for D1.
- Report a camera-scan change as unverified by this skill. Name the entry point used instead: the manual JAN field.
- Never report one entry point as verified by driving a different one.

## Features

| Feature | Journey | Covers |
| --- | --- | --- |
| [Capture](./capture.md) | `journeys/capture.mjs` | Manual JAN, invalid check digit, register an unknown JAN, open the verdict, `買った`, rescan of a known JAN |
| [Review](./review.md) | `journeys/review.mjs` | Unreviewed queue, the four-value intent with memo and tags, the seal on the verdict |
| [List](./list.md) | `journeys/list.mjs` | Search by JAN or name, empty result, open a row's verdict |
| [Sync](./sync.md) | `journeys/sync.mjs` | `今すぐ同期` on the settings screen, pending count reaches 0, the row appears in the D1 copy |

Not mapped yet, with no journey:

- On the register screen: the category suggestion (`分類の提案`, `これにする`, `違う`), the category picker, and the optional price and store (`価格・店舗を記録する（任意）`).
- On the verdict screen: `商品情報を編集` (the register screen in edit mode, with `保存` and `この商品を削除`), the related lists `同カテゴリの記録` and `同メーカーの記録`, and the purchase history.
- On the review screen: stars (`星をつける（任意）`) and deleting a review.
- On the list screen: the filter chips.
- On the settings screen: export and import (file downloads), theme switching, `接続を確認`, `更新を確認`, and the two wipe buttons.
