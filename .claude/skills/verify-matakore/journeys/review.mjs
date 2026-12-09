const NAME = '検証用ごま油'

export default async ({ page, step, shot, aria, idb, assert, uniqueJan }) => {
  const JAN = uniqueJan()

  await step('スキャン → 登録だけ（評価はまだ付けない）', async () => {
    await page.getByLabel('読めないときは手入力').fill(JAN)
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByLabel('商品名').fill(NAME)
    await page.getByRole('button', { name: '登録だけ' }).click()
    await page.getByRole('heading', { name: NAME }).waitFor()
  })

  await step('未評価タブに並ぶ', async () => {
    await page.getByRole('button', { name: /^未評価/ }).click()
    await page.getByRole('heading', { name: '未評価' }).waitFor()
    await page.getByRole('button', { name: new RegExp(NAME) }).waitFor()
    await shot('queue-has-item')
  })

  await step('メモとタグを書いて「また買う」を押す', async () => {
    await page.getByRole('button', { name: new RegExp(NAME) }).click()
    await page.getByText('また買う？').waitFor()
    await page.getByLabel(/一行メモ/).fill('香りが強い。炒め物向き')
    await page.getByLabel(/タグ/).fill('常備 中華')
    await shot('review-filled')
    await page.getByRole('button', { name: /また買う/ }).click()
    await page.getByRole('heading', { name: '未評価' }).waitFor()
    await page.getByRole('button', { name: new RegExp(NAME) }).waitFor({ state: 'detached' })
    await shot('queue-after-review')
  })

  await step('IndexedDB の評価', async () => {
    const review = (await idb('reviews')).find((r) => r.jan === JAN)
    assert(review?.intent === 'yes', `review intent = ${review?.intent}`)
    assert(review.memo === '香りが強い。炒め物向き' && review.tags.join(' ') === '常備 中華', `memo/tags = ${JSON.stringify(review)}`)
  })

  await step('同じ JAN を開くと判定に「また買う」の印とメモ', async () => {
    await page.getByRole('button', { name: 'スキャン' }).click()
    await page.getByLabel('読めないときは手入力').fill(JAN)
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByRole('heading', { name: NAME }).waitFor()
    await page.getByLabel('また買う', { exact: true }).waitFor()
    await page.getByText('「香りが強い。炒め物向き」').waitFor()
    await page.getByRole('button', { name: '評価を変える' }).waitFor()
    await shot('verdict-with-seal')
    await aria('verdict-with-seal')
  })
}
