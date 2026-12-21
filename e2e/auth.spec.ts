import { expect, test, type Page } from './fixtures.ts'
import { loginAs, signOut, viewportOf } from './helpers.ts'

const FORBIDDEN = '이 작업을 할 권한이 없어요.'
const REQUESTER_HOME = '어떤 일을 도와드릴까요?'

/** Opens `path` signed out (the session is dropped from a static file, as in helpers.ts). */
async function openSignedOut(page: Page, path: string) {
  await page.goto('/favicon.svg')
  await page.evaluate(() => localStorage.removeItem('ax-request-portal:session'))
  await page.goto(path)
}

async function startAsRequester(page: Page) {
  await page.getByRole('button', { name: /요청자로 시작/ }).click()
}

test('signing out of an admin page and in as a requester starts at home', async ({ page }, info) => {
  await loginAs(page, '관리자')
  await page.goto('/admin/users')
  await expect(page.getByRole('heading', { level: 1, name: '사용자와 역할' })).toBeVisible()

  await signOut(page, viewportOf(info))
  // A sign-out on purpose does not carry the page into the next sign-in.
  await expect(page).toHaveURL((url) => url.pathname === '/login' && url.search === '')

  await startAsRequester(page)
  await expect(page).toHaveURL((url) => url.pathname === '/')
  await expect(page.getByRole('heading', { name: REQUESTER_HOME })).toBeVisible()
  await expect(page.getByText(FORBIDDEN)).toHaveCount(0)
})

test('a deep link opened signed out returns there after signing in', async ({ page }) => {
  await openSignedOut(page, '/schedule')
  await expect(page).toHaveURL(
    (url) => url.pathname === '/login' && url.searchParams.get('next') === '/schedule',
  )

  await startAsRequester(page)
  await expect(page).toHaveURL((url) => url.pathname === '/schedule')
  await expect(page.getByRole('heading', { level: 1, name: '배포 일정' })).toBeVisible()
})

test('a next the new user may not open lands on home instead of "not allowed"', async ({ page }) => {
  await openSignedOut(page, `/login?next=${encodeURIComponent('/admin/users')}`)

  await startAsRequester(page)
  await expect(page).toHaveURL((url) => url.pathname === '/' && url.search === '')
  await expect(page.getByRole('heading', { name: REQUESTER_HOME })).toBeVisible()
  await expect(page.getByText(FORBIDDEN)).toHaveCount(0)
})

test('a signed-in visit to /login?next=/login goes home once, without a loop', async ({ page }) => {
  await loginAs(page, '요청자')
  // The main frame's URLs in order. WebKit reports one navigation more than once, so a repeat of the
  // same URL is not counted: only where the page went.
  const visited: string[] = []
  page.on('framenavigated', (frame) => {
    if (frame !== page.mainFrame()) return
    const { pathname, search } = new URL(frame.url())
    if (visited.at(-1) !== pathname + search) visited.push(pathname + search)
  })

  await page.goto(`/login?next=${encodeURIComponent('/login')}`)
  await expect(page).toHaveURL((url) => url.pathname === '/' && url.search === '')
  await expect(page.getByRole('heading', { name: REQUESTER_HOME })).toBeVisible()
  // The load itself, then one redirect home; a loop would keep going back to /login.
  expect(visited).toEqual([`/login?next=${encodeURIComponent('/login')}`, '/'])
})
