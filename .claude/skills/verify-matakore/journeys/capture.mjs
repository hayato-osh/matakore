const NAME = '検証用カレー 中辛'
const APP_RESOLVE_TIMEOUT_MS = 8000

export default async ({ page, step, shot, aria, idb, assert, uniqueJan }) => {
  const JAN = uniqueJan()
  const manual = page.getByLabel('読めないときは手入力')

  await step('チェックディジット違いは弾かれる', async () => {
    await manual.fill(JAN.slice(0, -1) + ((Number(JAN.at(-1)) + 1) % 10))
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByText('チェックディジットが一致する必要があります').waitFor()
    await shot('scan-invalid-jan')
  })

  await step('未知の JAN を開くと登録画面', async () => {
    await manual.fill(JAN)
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByRole('heading', { name: '新しい商品' }).waitFor()
    await page.getByText('商品名を探しています…').waitFor({ state: 'detached', timeout: APP_RESOLVE_TIMEOUT_MS * 2 })
    await shot('register-lookup-settled')
  })

  await step('商品名を入れて「登録して購入を記録」', async () => {
    await page.getByLabel('商品名').fill(NAME)
    await page.getByRole('button', { name: '登録して購入を記録' }).click()
    await page.getByRole('heading', { name: NAME }).waitFor()
    await page.getByText('1 回購入').waitFor()
    await page.getByLabel('未評価', { exact: true }).first().waitFor()
    await shot('verdict-after-register')
    await aria('verdict-after-register')
  })

  await step('判定画面で「買った」', async () => {
    await page.getByRole('button', { name: '買った' }).click()
    await page.getByText('購入を記録しました（2回目）').waitFor()
    await page.getByText('2 回購入').waitFor()
    await shot('verdict-bought-again')
  })

  await step('IndexedDB にその JAN の商品と購入2件', async () => {
    const product = (await idb('products')).find((p) => p.jan === JAN)
    const purchases = await idb('purchases')
    assert(product?.name === NAME, `product ${JAN} = ${JSON.stringify(product)}`)
    assert(purchases.filter((p) => p.jan === JAN).length === 2, `purchases for ${JAN} = 2`)
  })

  await step('スキャンタブから同じ JAN を開くと判定に直行', async () => {
    await page.getByRole('button', { name: 'スキャン' }).click()
    await manual.fill(JAN)
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByRole('heading', { name: NAME }).waitFor()
    await page.getByRole('button', { name: '買った' }).waitFor()
    await shot('rescan-goes-to-verdict')
  })
}
