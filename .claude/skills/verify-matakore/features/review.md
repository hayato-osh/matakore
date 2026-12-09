# Review

Rating happens later, from the unreviewed queue. The user picks one of four intents: `定番`, `また買う`, `微妙`, or `もういい`. A memo, tags, and stars are optional. The verdict screen then shows the intent as a seal.

## Sub-features

- `review-queue` lists every product that has no review, and shows the count on the tab bar.
- `review-pick` saves the intent, memo, and tags in one tap and returns to the previous screen.
- `review-seal` shows the seal, memo, and tags on the verdict screen, and the button changes to `評価を変える`.

## How to get to it (user POV)

- On the `未評価` tab, press a product row.
- On the verdict screen, press `評価する`, or `評価を変える` when a review exists.

## Driving it with verify.mjs

Preconditions: a product registered with `登録だけ` under a `uniqueJan()` JAN.

- **Queue.** Press the tab button `/^未評価/`. The heading `未評価` and a row button with the product name appear.
- **Fill.** Press the row. `また買う？` appears. Fill `/一行メモ/` and `/タグ/` (tags are separated by spaces).
- **Pick.** Press the button `/また買う/`. The app returns to the queue, and the row disappears.
- **Stored.** `idb('reviews')` has a row for the JAN with intent `yes`, the memo, and the tags array.
- **Seal.** Open the JAN from `スキャン`. The verdict shows a seal labelled `また買う`, the memo in `「…」`, and `評価を変える`.

## Gotchas

- Each intent button's accessible name joins its mark, label, and hint, for example `○ また買う 見かけたら買う`. Match it with a regex.
- A pick leaves the screen immediately. Fill the memo and tags before you press the intent.
- Stars stay hidden until the user presses the ghost button. They are secondary and not part of this map.
