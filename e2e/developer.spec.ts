import { expect, test } from './fixtures.ts'
import { expectNoHorizontalScroll, loginAs, openInApp } from './helpers.ts'

test('developer runs AI work from the report, tests it on the preview and approves it', async ({ page }) => {
  test.setTimeout(90_000)
  await loginAs(page, '담당자')
  await expect(page.getByRole('heading', { name: /내 차례인 요청/ })).toBeVisible()
  await expectNoHorizontalScroll(page)

  await openInApp(page, '/requests/1026')
  await expect(page.getByRole('heading', { name: '구현 확인 보고서' })).toBeVisible()
  await expect(page.getByText('조건부 가능').first()).toBeVisible()
  // What the AI could not confirm, and the project rule the plan breaks
  await expect(page.getByRole('heading', { name: '확인되지 않은 가정' })).toBeVisible()
  await expect(page.getByText('충돌', { exact: true })).toBeVisible()
  await expectNoHorizontalScroll(page)

  await page.getByRole('button', { name: '작업 수행' }).click()
  const run = page.getByRole('dialog', { name: 'AI에게 작업을 맡길까요?' })
  // Every assumption has to be ticked before the AI may start.
  const start = run.getByRole('button', { name: '작업 수행' })
  await expect(start).toBeDisabled()
  await run.getByRole('checkbox', { name: /앱을 다시 배포하지 않아도/ }).check()
  await expect(start).toBeEnabled()
  await run.getByLabel('담당자 메모').fill('동의 상태는 서버 임시 저장으로 옮겨 주세요.')
  await start.click()
  await expect(page.getByText('AI 작업 중').first()).toBeVisible()
  await expect(page.getByText('AI가 작업하고 있어요')).toBeVisible()

  // The simulated AI takes 20 s; the detail page polls by itself.
  const test_ = page.getByRole('region', { name: '미리보기에서 완료 기준을 테스트해 주세요' })
  await expect(test_).toBeVisible({ timeout: 40_000 })
  await expect(page.getByText(/기존 테스트 \d+\/\d+ 통과/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'MR 열기' })).toHaveAttribute('href', /merge_requests/)
  await expect(test_.getByRole('link', { name: '미리보기 열기' })).toHaveAttribute(
    'href',
    /^https:\/\/preview\.example\.com\/pr-\d+\/$/,
  )

  // Record one regression check.
  const regression = page.getByRole('region', { name: '회귀 테스트' }).getByRole('group').first()
  await regression.getByRole('button', { name: '통과' }).click()
  await expect(regression.getByRole('button', { name: '통과' })).toHaveAttribute('aria-pressed', 'true')

  // Approving waits until every criterion passed on the preview.
  const approve = test_.getByRole('button', { name: '승인하고 확인 요청' })
  await expect(approve).toBeDisabled()
  for (const pass of await test_.getByRole('button', { name: '통과' }).all()) await pass.click()
  await test_.getByLabel(/요청자에게 전할 말/).fill('설정 화면에서 동의를 바꿔 보세요.')
  await approve.click()
  await expect(page.getByText('요청자에게 결과 확인을 요청했어요.')).toBeVisible()
  await expect(page.getByText('요청자 확인').first()).toBeVisible()
  await expectNoHorizontalScroll(page)
})

test('developer asks the requester the report’s open question', async ({ page }) => {
  await loginAs(page, '담당자')
  await openInApp(page, '/requests/1026')
  await page.getByRole('button', { name: /요청자에게 묻기/ }).click()
  const ask = page.getByRole('dialog', { name: '요청자에게 무엇을 물을까요?' })
  await expect(ask.getByLabel('질문 1')).toHaveValue(/약관 전문 팝업/)
  await ask.getByRole('button', { name: '제출' }).click()
  await expect(page.getByText('추가 정보 필요').first()).toBeVisible()
})

test('developer sends the AI back with a revision note', async ({ page }) => {
  await loginAs(page, '담당자')
  await openInApp(page, '/requests/1024')
  await expect(page.getByText('MR !57')).toBeVisible()
  await expect(page.getByText('기존 테스트 128/128 통과')).toBeVisible()
  // A criterion fails on the preview; the revision note starts from it.
  const test_ = page.getByRole('region', { name: '미리보기에서 완료 기준을 테스트해 주세요' })
  await expect(test_.getByRole('link', { name: '미리보기 열기' })).toBeVisible()
  await test_.getByRole('button', { name: '실패' }).first().click()
  await test_.getByLabel('어떻게 안 되는지 적어 주세요').fill('잠금 해제 버튼을 누르면 바로 풀려요')
  await expect(
    test_.getByText('안 되는 기준이 있으면 AI 작업의 ‘수정 요청’으로 다시 맡겨 주세요.'),
  ).toBeVisible()
  await page.getByRole('button', { name: '수정 요청' }).click()
  const sheet = page.getByRole('dialog', { name: 'AI에게 무엇을 고치라고 할까요?' })
  await expect(sheet.getByLabel('수정할 내용')).toHaveValue(/잠금 해제 버튼을 누르면 바로 풀려요/)
  await sheet.getByLabel('수정할 내용').fill('잠금 해제 버튼에 확인 대화상자를 추가해 주세요.')
  await sheet.getByRole('button', { name: '수정 요청' }).click()
  await expect(page.getByText('AI 작업 중').first()).toBeVisible()
  await expect(page.getByText('2번째 시도')).toBeVisible()
})

test('developer sees when a confirmed request went live', async ({ page }) => {
  await loginAs(page, '담당자')
  await openInApp(page, '/requests/1019')
  await expect(page.getByText('완료', { exact: true }).first()).toBeVisible()
  await expect(page.getByText(/운영 반영됨$/)).toBeVisible()
  // Nothing to schedule: the requester's confirmation put it live.
  await expect(page.getByRole('button', { name: /배포/ })).toHaveCount(0)
})

test('assigned list and regression queue fit the screen', async ({ page }) => {
  await loginAs(page, '담당자')
  await openInApp(page, '/work')
  await expect(page.getByRole('heading', { level: 1, name: '배정된 요청' })).toBeVisible()
  await expect(page.getByRole('link', { name: /#1024/ })).toBeVisible()
  await expectNoHorizontalScroll(page)
  await page.getByRole('radio', { name: /요청자 확인 대기/ }).click()
  await expect(page.getByRole('link', { name: /#1021/ })).toBeVisible()

  await openInApp(page, '/work/regression')
  await expect(page.getByRole('heading', { level: 1, name: '회귀 테스트' })).toBeVisible()
  await expect(page.getByRole('link', { name: '로그인 5회 실패 시 안내 문구 추가' })).toBeVisible()
  await expectNoHorizontalScroll(page)
})
