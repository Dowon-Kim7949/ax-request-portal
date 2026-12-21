/**
 * One request from intake to release, handed between the requester and the
 * developer in one browser the way people do it: sign out (to /login, no
 * `next`) and start again as the other role. The role specs cover each step
 * on seeded requests; this one checks that the steps connect, and that people
 * act three times: the developer approves the work and tests it, and the
 * requester's confirmation puts it live.
 *
 * The mock's AI is real time: the report takes 6 s, the work 20 s and the
 * merge 3 s (appConfig.mock), and the detail page polls until they finish.
 */
import { expect, test, type Page } from './fixtures.ts'
import { expectNoHorizontalScroll, loginAs, openInApp, switchRole, viewportOf } from './helpers.ts'

const TITLE = '공지사항 첨부파일 미리보기'

/** Opens the request from a list by its title (no deep link: the lists must lead there). */
async function openFromList(page: Page, path: string) {
  await openInApp(page, path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('link', { name: new RegExp(TITLE) }).click()
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
}

test('a request goes from intake to release', async ({ page }, info) => {
  test.setTimeout(150_000)
  const viewport = viewportOf(info)

  // Requester: files the request through the wizard.
  await loginAs(page, '요청자')
  await openInApp(page, '/requests/new?project=p-portal')
  await page.getByRole('radio', { name: /기존 기능 변경/ }).click() // auto-advances
  await page.getByRole('button', { name: '공지사항' }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByLabel('요청 제목').fill(TITLE)
  await page.getByLabel('지금 동작').fill('첨부파일을 내려받아야만 내용을 볼 수 있다')
  await page.getByLabel('원하는 동작').fill('PDF 첨부파일을 공지 화면에서 바로 미리 본다')
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByLabel('완료 기준 1').fill('PDF 첨부파일을 누르면 내려받지 않고 공지 화면 안에서 열린다')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByRole('heading', { name: /마지막으로/ })).toBeVisible()
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByRole('heading', { name: '이대로 제출할까요?' })).toBeVisible()
  await page.getByRole('button', { name: '요청 제출' }).click()
  await expect(page).toHaveURL(/\/requests\/\d+$/)
  const path = new URL(page.url()).pathname
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()

  // The AI writes the report; with nothing for the requester to confirm, it goes to the developer.
  await expect(page.getByText('담당자가 요청을 검토하고 있어요.', { exact: false })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page.getByRole('heading', { name: '이렇게 진행해도 될까요?' })).toBeHidden()
  await expectNoHorizontalScroll(page)

  // Developer: finds it in the assigned list, reads the report and lets the AI work.
  await switchRole(page, viewport, '담당자')
  await openFromList(page, '/work')
  await expect(page.getByRole('heading', { name: '구현 확인 보고서' })).toBeVisible()
  await page.getByRole('button', { name: '작업 수행' }).click()
  const run = page.getByRole('dialog', { name: 'AI에게 작업을 맡길까요?' })
  await expect(run).toBeVisible()
  // Every assumption the report made has to be confirmed before the AI may start.
  for (const assumption of await run.getByRole('checkbox').all()) await assumption.check()
  await run.getByRole('button', { name: '작업 수행' }).click()
  await expect(page.getByText('AI가 작업하고 있어요')).toBeVisible()

  // The AI opens a merge request; the developer tests it on the preview and approves it.
  const test_ = page.getByRole('region', { name: '미리보기에서 완료 기준을 테스트해 주세요' })
  await expect(test_).toBeVisible({ timeout: 40_000 })
  await expect(page.getByRole('link', { name: 'MR 열기' })).toHaveAttribute('href', /merge_requests/)
  await expectNoHorizontalScroll(page)
  for (const pass of await test_.getByRole('button', { name: '통과' }).all()) await pass.click()
  await expect(test_.getByText('1/1 테스트')).toBeVisible()
  await test_.getByRole('button', { name: '승인하고 확인 요청' }).click()
  await expect(page.getByText('요청자에게 결과 확인을 요청했어요.')).toBeVisible()
  await expect(test_).toBeHidden()

  // Requester: looks at what the developer tested and confirms, which puts it live.
  await switchRole(page, viewport, '요청자')
  await openFromList(page, '/requests')
  const check = page.getByRole('region', { name: '결과를 확인해 주세요' })
  await expect(check).toBeVisible()
  await expect(check.getByText('PDF 첨부파일을 누르면 내려받지 않고 공지 화면 안에서 열린다')).toBeVisible()
  await expectNoHorizontalScroll(page)
  await check.getByRole('button', { name: '확인했어요' }).click()
  await page
    .getByRole('dialog', { name: '실제 서비스에 반영할까요?' })
    .getByRole('button', { name: '반영해 주세요' })
    .click()
  await expect(page.getByText('확인해 주셔서 고마워요. 실제 서비스에 반영하고 있어요.')).toBeVisible()
  // The backend merges the pull request; the page polls until it is live.
  await expect(page.getByText('실제 서비스에 반영됐어요.')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/운영 반영됨$/)).toBeVisible()

  // The developer sees it done, with nothing left to do.
  await switchRole(page, viewport, '담당자')
  await openInApp(page, path)
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
  await expect(page.getByText('완료', { exact: true }).first()).toBeVisible()
  await expectNoHorizontalScroll(page)
})
