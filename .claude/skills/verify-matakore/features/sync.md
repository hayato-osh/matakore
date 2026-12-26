# Sync

Every write to products, purchases, reviews, or categories is queued and sent to D1 in the background. The settings screen shows the pending count and the last sync time, and has a manual `今すぐ同期` button. A new device pulls the D1 copy on its first sync.

## Sub-features

- `sync-manual` sends the queue when the user presses `今すぐ同期`, and shows `同期できました`.
- `sync-pending` shows the `未送信` count, which drops to 0 after a sync.
- `sync-backup` stores the rows in D1, so they appear in `/api/backup`.
- `sync-pull` fills a new, empty browser with the rows already in D1. Every journey sees this, but no journey asserts it.

## How to get to it (user POV)

- Open the `設定` tab and go to the `同期` section.
- Sync also runs in the background after a write, when the app opens, when the app returns to the foreground, and when the network returns.

## Driving it with verify.mjs

Preconditions: a product registered with `登録して購入を記録` under a `uniqueJan()` JAN.

- **Sync.** Press `設定`, then `今すぐ同期`. `同期できました` appears, and the `dd` after `未送信` reads `0`.
- **D1 copy.** `api('/api/backup')` returns 200. Its `products` contain the JAN and name, and its `purchases` contain the JAN. Save the backup with `save('backup.json', …)`.

## Gotchas

- Background sync may finish before you press the button. Assert the end state, which is the pending count 0 and the row in the backup. Do not assert that the button did the work.
- `DEV_NO_AUTH` maps every request to one dev user. A logged-out state cannot be reproduced locally.
- Rows from earlier runs in the same instance come down on first open, so the `未評価` badge can exceed 1. `down` and then `up` give an empty D1.
