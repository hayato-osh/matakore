export default async ({ page, step, shot, assert, uniqueJan }) => {
  const JAN = uniqueJan()
  const NAME = `検証用ポン酢 ${JAN}`

  await step('スキャン → 登録だけ', async () => {
    await page.getByLabel('読めないときは手入力').fill(JAN)
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByLabel('商品名').fill(NAME)
    await page.getByRole('button', { name: '登録だけ' }).click()
    await page.getByRole('heading', { name: NAME }).waitFor()
  })

  const search = page.getByRole('searchbox')
  const row = page.getByRole('button', { name: new RegExp(NAME) })

  await step('一覧で JAN を検索すると1件だけ', async () => {
    await page.getByRole('button', { name: '一覧' }).click()
    await page.getByRole('heading', { name: '一覧' }).waitFor()
    await search.fill(JAN)
    await row.waitFor()
    await page.getByText(/^1 \/ \d+ 件$/).waitFor()
    await shot('list-search-jan')
  })

  await step('無い語では「該当なし。」', async () => {
    await search.fill('存在しない語ZZZ')
    await page.getByText('該当なし。').waitFor()
    assert((await row.count()) === 0, 'no row for a miss')
    await shot('list-search-miss')
  })

  await step('商品名で検索して行から判定へ', async () => {
    await search.fill('ポン酢')
    await row.click()
    await page.getByRole('heading', { name: NAME }).waitFor()
    await page.getByRole('button', { name: '買った' }).waitFor()
    await shot('list-to-verdict')
  })
}
