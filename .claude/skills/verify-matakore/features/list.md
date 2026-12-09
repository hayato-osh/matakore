# List

The list tab shows every saved product grouped by intent. It has a search box and filter chips for the intents and for unreviewed products. Pressing a row opens the product's verdict screen.

## Sub-features

- `list-search` filters by product name, maker, memo, tag, or JAN. The header shows `<shown> / <total> 件`.
- `list-empty` shows `該当なし。` when nothing matches.
- `list-open` opens the verdict screen from a row.
- `list-filter` filters with the chips `すべて`, the four intents, and `未評価`. No journey covers this yet.

## How to get to it (user POV)

- Press the `一覧` tab.

## Driving it with verify.mjs

Preconditions: a product registered under a `uniqueJan()` JAN.

- **Search by JAN.** Press `一覧` and fill the `searchbox` with the JAN. One row with the name appears, and the header reads `1 / N 件`.
- **Miss.** Fill the searchbox with a word no product contains. `該当なし。` appears, and the row is gone.
- **Open.** Search by part of the name and press the row. The verdict heading and `買った` appear.

## Gotchas

- The search box has no label. Select it with `getByRole('searchbox')`.
- Rows from earlier runs can come down through sync. Put the JAN in the product name, so a name search cannot match an older row.
