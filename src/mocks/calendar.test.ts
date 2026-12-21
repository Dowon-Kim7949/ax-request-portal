/**
 * The mock API keeps one business calendar: the head office's (Asia/Seoul by
 * default), whatever the time zone of the server, the browser or the tests.
 */
import { describe, expect, it } from 'vitest'
import type { WorkRequest } from '../domain/model'
import { DEFAULT_ROLE_PERMISSIONS } from '../domain/roles'
import { businessDate, MockEngine, type MockState } from './engine'
import { buildSeedState } from './seed'

const NOW = new Date('2026-11-02T03:00:00.000Z') // 12:00 on November 2 in Seoul
const OPTS = { reportSeconds: 6, workSeconds: 20, rolePermissions: DEFAULT_ROLE_PERMISSIONS }
const seeded = buildSeedState(NOW, OPTS)

/** 23:59 on October 31 in Seoul, and one minute later: 00:00 on November 1 (still Oct 31 in UTC) */
const LAST_MINUTE_OF_OCTOBER = '2026-10-31T14:59:00.000Z'
const FIRST_MINUTE_OF_NOVEMBER = '2026-10-31T15:00:00.000Z'
const EARLY_MORNING_NOVEMBER_1 = '2026-10-31T23:30:00.000Z' // 08:30 in Seoul

const user = (state: MockState, id: string) => state.users.find((u) => u.id === id)!
const exec = (state: MockState) => state.users.find((u) => u.role === 'executive')!

/** A copy of the seed where one shipped request was filed and released at `at`. */
function withShippedAt(at: string, opts: object = {}) {
  const state = structuredClone(seeded)
  const r = state.requests.find((x) => x.status === 'done')!
  r.createdAt = at
  r.release = { ...r.release, releasedAt: at }
  return { engine: new MockEngine(state, { ...OPTS, ...opts }), state, request: r }
}

describe('business calendar', () => {
  it('counts "today" in Seoul', () => {
    const engine = new MockEngine(structuredClone(seeded), OPTS)
    expect(engine.today(new Date('2026-11-02T14:59:59Z'))).toBe('2026-11-02')
    expect(engine.today(new Date('2026-11-02T15:00:00Z'))).toBe('2026-11-03')
    expect(businessDate(FIRST_MINUTE_OF_NOVEMBER)).toBe('2026-11-01')
  })

  it('puts requests filed and released between 00:00 and 09:00 in Seoul in the new month', () => {
    const before = withShippedAt(LAST_MINUTE_OF_OCTOBER)
    const after = withShippedAt(FIRST_MINUTE_OF_NOVEMBER)
    const morning = withShippedAt(EARLY_MORNING_NOVEMBER_1)
    const month = (w: ReturnType<typeof withShippedAt>, m: string) =>
      w.engine.dashboard(exec(w.state), m, NOW)

    expect(month(after, '2026-11').received).toBe(month(before, '2026-11').received + 1)
    expect(month(after, '2026-11').done).toBe(month(before, '2026-11').done + 1)
    expect(month(after, '2026-10').received).toBe(month(before, '2026-10').received - 1)
    expect(month(after, '2026-10').done).toBe(month(before, '2026-10').done - 1)
    expect(month(morning, '2026-11').received).toBe(month(after, '2026-11').received)
    expect(month(morning, '2026-11').done).toBe(month(after, '2026-11').done)
  })

  it('shows a release on the schedule on its Seoul date', () => {
    const { engine, state, request } = withShippedAt(EARLY_MORNING_NOVEMBER_1)
    const day = (d: string) =>
      engine.releases(user(state, 'u-kim'), d, d).flatMap((g) => g.requests.map((r) => r.id))
    expect(day('2026-11-01')).toContain(request.id)
    expect(day('2026-10-31')).not.toContain(request.id)
  })

  it('lists every request company-wide, and says which ones the viewer may open', () => {
    const state = structuredClone(seeded)
    const engine = new MockEngine(state, OPTS)
    const requester = state.users.find((u) => u.role === 'requester')!
    const listed = engine.releases(requester).flatMap((g) => g.requests)
    const byId = new Map(state.requests.map((r) => [r.id, r]))
    expect(listed.some((r) => byId.get(r.id)!.requesterId !== requester.id)).toBe(true)
    for (const r of listed) expect(r.canOpen).toBe(engine.canRead(requester, byId.get(r.id)!))
    expect(
      engine
        .releases(exec(state))
        .flatMap((g) => g.requests)
        .every((r) => r.canOpen),
    ).toBe(true)
  })

  it('books AI spending of the early morning in Seoul to the new month', () => {
    const state = structuredClone(seeded)
    const template = state.aiUsage[0]!
    state.aiUsage.push({ ...template, id: 'au-boundary', at: FIRST_MINUTE_OF_NOVEMBER, costKrw: 1_000 })
    const withEntry = new MockEngine(state, OPTS)
    const without = new MockEngine(structuredClone(seeded), OPTS)
    expect(withEntry.budget('2026-11').spentKrw).toBe(without.budget('2026-11').spentKrw + 1_000)
    expect(withEntry.budget('2026-10').spentKrw).toBe(without.budget('2026-10').spentKrw)
    const daily = withEntry.aiUsageReport(user(state, 'u-yoon'), '2026-11').daily
    expect(daily.some((d) => d.date === '2026-11-01')).toBe(true)
  })

  it('follows another head office when configured', () => {
    const tz = { timeZone: 'America/Los_Angeles' }
    const after = withShippedAt(FIRST_MINUTE_OF_NOVEMBER, tz) // 08:00 on October 31 in Los Angeles
    const before = withShippedAt(LAST_MINUTE_OF_OCTOBER, tz)
    expect(after.engine.today(NOW)).toBe('2026-11-01')
    expect(after.engine.dashboard(exec(after.state), '2026-10', NOW).received).toBe(
      before.engine.dashboard(exec(before.state), '2026-10', NOW).received,
    )
  })

  it('flags a delay once the desired date has passed in Seoul', () => {
    const engine = new MockEngine(structuredClone(seeded), OPTS)
    const open = engine.state.requests.find((r) => r.status === 'verification')!
    const due = { ...open, desiredDate: '2026-11-02' } as WorkRequest
    // 23:59 on November 2 in Seoul: due today, not late. One minute later it is.
    expect(engine.isDelayed(due, engine.today(new Date('2026-11-02T14:59:00Z')))).toBe(false)
    expect(engine.isDelayed(due, engine.today(new Date('2026-11-02T15:00:00Z')))).toBe(true)
  })
})
