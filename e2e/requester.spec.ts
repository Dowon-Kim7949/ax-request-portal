import { expect, test } from './fixtures.ts'
import {
  COLD_START_TIMEOUT,
  expectNoHorizontalScroll,
  expectSignedIn,
  loginAs,
  openInApp,
} from './helpers.ts'

test('requester files a request through the wizard', async ({ page }) => {
  await loginAs(page, '요청자')

  // Start from the service list on the home screen: the project is preselected.
  await page
    .getByRole('region', { name: '어느 서비스에 대한 요청인가요?' })
    .getByRole('link', { name: /고객 포털 웹/ })
    .click()
  await expect(page.getByRole('heading', { name: '어떤 종류의 요청인가요?' })).toBeVisible()
  await expectNoHorizontalScroll(page)

  await page.getByRole('radio', { name: /기존 기능 변경/ }).click() // auto-advances
  await expect(page.getByRole('heading', { name: '어느 화면이나 기능인가요?' })).toBeVisible()
  await page.getByRole('button', { name: '공지사항' }).click()
  await page.getByRole('button', { name: '다음' }).click()

  await expect(page.getByRole('heading', { name: /지금은 어떻고/ })).toBeVisible()
  // Validation keeps the user on the step
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('제목을 2자 이상 적어 주세요.')).toBeVisible()
  await page.getByLabel('요청 제목').fill('공지사항 검색 추가')
  await page.getByLabel('지금 동작').fill('공지가 많아 원하는 공지를 찾기 어렵다')
  await page.getByLabel('원하는 동작').fill('제목으로 공지를 검색하고 싶다')
  await page.getByRole('button', { name: '다음' }).click()

  await expect(page.getByRole('heading', { name: '무엇이 되면 완료인가요?' })).toBeVisible()
  await page.getByLabel('완료 기준 1').fill('검색어를 입력하면 제목에 그 단어가 있는 공지만 보인다')
  await page.getByRole('button', { name: '기준 추가' }).click()
  await page.getByLabel('완료 기준 2').fill('깔끔하게')
  await page.getByRole('button', { name: '다음' }).click()

  await expect(page.getByRole('heading', { name: /마지막으로/ })).toBeVisible()
  await page.getByRole('button', { name: '다음' }).click()

  // Review: the submission check flags the vague criterion but does not block
  await expect(page.getByRole('heading', { name: '이대로 제출할까요?' })).toBeVisible()
  await expect(page.getByText(/확인해 보면 좋은 점 \d+개/)).toBeVisible()
  await expectNoHorizontalScroll(page)
  await page.getByRole('button', { name: '요청 제출' }).click()

  await expect(page).toHaveURL(/\/requests\/\d+$/)
  await expect(page.getByRole('heading', { level: 1, name: '공지사항 검색 추가' })).toBeVisible()
  await expect(page.getByText('검토 중').first()).toBeVisible()
  await expectNoHorizontalScroll(page)
})

test('wizard draft survives a reload', async ({ page }) => {
  await loginAs(page, '요청자')
  await openInApp(page, '/requests/new?project=p-field')
  await page.getByRole('radio', { name: /버그/ }).click()
  // The type moves on by itself; "다음" before the next step shows would act on the type step again.
  await expect(page.getByRole('heading', { name: '어느 화면이나 기능인가요?' })).toBeVisible()
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByLabel('요청 제목').fill('사진이 가끔 안 올라감')
  await expect(page.getByLabel('요청 제목')).toHaveValue('사진이 가끔 안 올라감')
  // Saved to the account a moment after typing stops; the address names the draft, the step stays.
  await expect(page.getByText('계정에 저장됨')).toBeVisible()
  await expect(page).toHaveURL((url) => /^draft-/.test(url.searchParams.get('draft') ?? ''))
  const saved = page.url()
  await page.reload()
  await expect(page.getByLabel('요청 제목')).toHaveValue('사진이 가끔 안 올라감', {
    timeout: COLD_START_TIMEOUT,
  })
  expect(page.url()).toBe(saved)
  await expectNoHorizontalScroll(page)
})

test('requester confirms the result the developer tested, which puts it live', async ({ page }) => {
  await loginAs(page, '요청자')
  await openInApp(page, '/requests/1021')
  const check = page.getByRole('region', { name: '결과를 확인해 주세요' })
  await expect(check).toBeVisible()
  // What changed, what the developer tested, and the change itself.
  await expect(check.getByRole('img', { name: /바뀐 화면 미리보기/ })).toBeVisible()
  await expect(check.getByRole('link', { name: '바뀐 화면 보기' })).toHaveAttribute(
    'href',
    /preview\.example\.com/,
  )
  await expectNoHorizontalScroll(page)

  await check.getByRole('button', { name: '확인했어요' }).click()
  await page
    .getByRole('dialog', { name: '실제 서비스에 반영할까요?' })
    .getByRole('button', { name: '반영해 주세요' })
    .click()
  // The backend merges it (3 s in the mock); the page follows by itself.
  await expect(page.getByText('실제 서비스에 반영됐어요.')).toBeVisible({ timeout: 20_000 })
  await expect(check).toBeHidden()
})

test('requester reports a problem instead, with a note', async ({ page }) => {
  await loginAs(page, '요청자')
  await openInApp(page, '/requests/1017')
  const check = page.getByRole('region', { name: '결과를 확인해 주세요' })
  await check.getByRole('button', { name: '문제가 있어요' }).click()
  const sheet = page.getByRole('dialog', { name: '문제가 있어요' })
  const submit = sheet.getByRole('button', { name: '제출' })
  await expect(submit).toBeDisabled()
  await sheet.getByLabel('어떤 문제가 있는지 적어 주세요').fill('저장해도 통계에 바로 안 보여요.')
  await submit.click()
  await expect(page.getByText('담당자에게 전달했어요.', { exact: false })).toBeVisible()
  await expect(page.getByText('수정 중').first()).toBeVisible()
})

test('requester answers the developer’s questions', async ({ page }) => {
  // #1022 belongs to the sales requester, who is not a demo button: sign in with the form.
  await page.goto('/login')
  await page.getByLabel('이메일').fill('sales@example.com')
  await page.getByLabel('비밀번호').fill('demo')
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  await expectSignedIn(page)
  await openInApp(page, '/requests/1022')
  await expect(page.getByRole('heading', { name: '담당자가 물어본 것' })).toBeVisible()
  await page.getByLabel('답변').fill('월간 매출 리포트입니다. 3초 안에 열리면 충분합니다.')
  await page.getByRole('button', { name: '답변 보내기' }).click()
  await expect(page.getByText('요청자 답변')).toBeVisible()
})

test('requester files audit findings pasted from a table', async ({ page }) => {
  await loginAs(page, '요청자')
  await openInApp(page, '/requests/new?project=p-portal')
  await page.getByRole('radio', { name: /외부 요건 대응/ }).click() // auto-advances
  await page.getByRole('button', { name: '로그인', exact: true }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByLabel('요청 제목').fill('보안 점검 지적 조치')
  await page.getByLabel('원하는 동작').fill('현장평가 지적 2건을 기준에 맞게 고친다')
  await page.getByRole('button', { name: '다음' }).click()

  await expect(page.getByRole('heading', { name: '받은 지적을 항목별로 적어 주세요' })).toBeVisible()
  await page.getByLabel('어디서 받은 지적인가요?').fill('보안 점검 현장평가')
  await page
    .getByLabel('표에서 붙여 넣기')
    .fill(
      '지적 24\t2.3.1\t처리방침 링크가 없다\t링크가 항상 보인다\n지적 25\t오류 문구가 계정 유무를 알려 준다',
    )
  await page.getByRole('button', { name: '항목으로 가져오기' }).click()
  await expect(page.getByText('항목 2', { exact: true })).toBeVisible()
  await expectNoHorizontalScroll(page)
  await page.getByRole('button', { name: '다음' }).click()
  // The step moves after an async validation: a second click before then lands on the same step.
  await expect(page.getByRole('heading', { name: '마지막으로 알려 주실 것이 있나요?' })).toBeVisible()
  await page.getByRole('button', { name: '다음' }).click()

  await expect(page.getByRole('heading', { name: '이대로 제출할까요?' })).toBeVisible()
  await page.getByRole('button', { name: '요청 제출' }).click()
  await expect(page).toHaveURL(/\/requests\/\d+$/)
  // Each finding became an acceptance criterion.
  await expect(page.getByText('[지적 24] 링크가 항상 보인다')).toBeVisible()
  await expect(page.getByText('[지적 25] 오류 문구가 계정 유무를 알려 준다')).toBeVisible()
})
