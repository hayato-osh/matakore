const NAME = '検証用のり佃煮'

export default async ({ page, step, shot, api, save, assert, uniqueJan }) => {
  const JAN = uniqueJan()

  await step('スキャン → 登録して購入を記録', async () => {
    await page.getByLabel('読めないときは手入力').fill(JAN)
    await page.getByRole('button', { name: '開く' }).click()
    await page.getByLabel('商品名').fill(NAME)
    await page.getByRole('button', { name: '登録して購入を記録' }).click()
    await page.getByRole('heading', { name: NAME }).waitFor()
  })

  await step('設定 → 今すぐ同期', async () => {
    await page.getByRole('button', { name: '設定' }).click()
    await page.getByRole('heading', { name: '設定' }).waitFor()
    await page.getByRole('button', { name: '今すぐ同期' }).click()
    await page.getByText('同期できました').waitFor()
    const pending = page.locator('dt', { hasText: '未送信' }).locator('xpath=following-sibling::dd')
    await page.waitForFunction((el) => el?.textContent === '0', await pending.elementHandle())
    await page.getByText('同期できました').scrollIntoViewIfNeeded()
    await shot('settings-synced')
  })

  await step('D1 の控え（/api/backup）にその JAN の商品と購入がある', async () => {
    const backup = await api('/api/backup')
    save('backup.json', backup.body)
    assert(backup.status === 200, `/api/backup status ${backup.status}`)
    assert(backup.body.products.some((p) => p.jan === JAN && p.name === NAME), `backup has product ${JAN}`)
    assert(backup.body.purchases.some((p) => p.jan === JAN), `backup has purchase for ${JAN}`)
  })
}
