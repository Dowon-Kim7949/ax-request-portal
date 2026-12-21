import { describe, expect, it } from 'vitest'
import { Project, User, WorkRequest } from '../domain/model'
import { DEFAULT_ROLE_PERMISSIONS } from '../domain/roles'
import { businessDate, MockEngine } from './engine'
import { buildSeedState } from './seed'

const NOW = new Date('2026-11-02T03:00:00.000Z')
const OPTS = { reportSeconds: 6, workSeconds: 20, rolePermissions: DEFAULT_ROLE_PERMISSIONS }

describe('seed data', () => {
  const state = buildSeedState(NOW, OPTS)
  const byId = (id: number) => state.requests.find((r) => r.id === id)!

  it('conforms to the API contract', () => {
    for (const u of state.users) expect(User.safeParse(u).error).toBeUndefined()
    for (const p of state.projects) expect(Project.safeParse(p).error).toBeUndefined()
    for (const r of state.requests) expect(WorkRequest.safeParse(r).error, `#${r.id}`).toBeUndefined()
  })

  it('is fictional: example domains only', () => {
    for (const u of state.users) expect(u.email).toMatch(/@example\.com$/)
    for (const p of state.projects)
      expect(p.repository.url).toMatch(/^https:\/\/(gitlab\.example\.com|github\.com\/acme)\//)
  })

  it('keeps every timeline in chronological order', () => {
    for (const r of state.requests) {
      const times = r.timeline.map((t) => t.at)
      expect(times, `#${r.id}`).toEqual([...times].sort())
    }
  })

  it('puts each showcase request in the intended state', () => {
    const expected: Record<number, string> = {
      1012: 'done',
      1013: 'done',
      1014: 'done',
      1015: 'done',
      1016: 'rejected',
      1017: 'verification',
      1018: 'cancelled',
      1019: 'done',
      1020: 'done',
      1021: 'verification',
      1022: 'info_needed',
      1023: 'changes_requested',
      1024: 'code_review',
      1025: 'in_progress',
      1026: 'review',
      1027: 'reporting',
      1028: 'review',
      1029: 'verification',
    }
    for (const [id, status] of Object.entries(expected))
      expect(byId(Number(id)).status, `#${id}`).toBe(status)
    expect(state.nextRequestId).toBe(1030)
  })

  it('turns each audit finding of #1029 into its own acceptance criterion', () => {
    const r = byId(1029)
    expect(r.checklist?.map((k) => k.criterionId)).toEqual(['c1', 'c2', 'c3'])
    expect(r.acceptanceCriteria.map((c) => c.text)).toEqual([
      '[지적 24] 로그인 화면 아래에 처리방침 링크가 항상 보인다',
      '[지적 25] 아이디와 비밀번호 중 무엇이 틀렸는지 구분하지 않는다',
      '[지적 27] 연락처 가운데 네 자리가 가려져 보인다',
    ])
    expect(r.verification.map((v) => v.criterionId)).toEqual(['c1', 'c2', 'c3'])
  })

  it('asks the requester of #1028 to pick the screen and how far the change goes, with the scope check on', () => {
    const scoped = buildSeedState(NOW, { ...OPTS, scopeCheck: true })
    const scopedById = (id: number) => scoped.requests.find((r) => r.id === id)!
    expect(scopedById(1028).status).toBe('scope_check')
    const questions = scopedById(1028).scope?.proposal.questions ?? []
    expect(questions.map((q) => q.id)).toEqual(['q-screen', 'q-extent'])
    expect(questions[1]?.recommended).toBe('only')
    // Every request a developer works on has a confirmed scope.
    for (const id of [1017, 1021, 1024, 1026]) expect(scopedById(id).scope?.decision, `#${id}`).toBeDefined()
    // Off (the default), nobody is asked and the report goes straight to the developer.
    expect(byId(1028).scope).toBeUndefined()
  })

  it('puts the released requests live by a merge of the pull request the developer approved', () => {
    for (const id of [1012, 1019, 1020]) {
      const r = byId(id)
      expect(r.release?.approvedSha, `#${id}`).toBe(r.work?.mergeRequest?.headSha)
      expect(r.release?.commit, `#${id}`).toMatch(/^[0-9a-f]{16}$/)
      expect(r.timeline.map((e) => e.event).slice(-3), `#${id}`).toEqual([
        'approveWork',
        'confirmResult',
        'released',
      ])
    }
  })

  it('reproduces the work-detail showcase for #1024', () => {
    const r = byId(1024)
    expect(r.work?.mergeRequest).toMatchObject({ number: 57, filesChanged: 4, additions: 86, deletions: 12 })
    expect(r.work?.tests).toEqual({
      existingPassed: 128,
      existingTotal: 128,
      criteriaPassed: 2,
      criteriaTotal: 2,
    })
    expect(r.report?.wikiTrust).toBe('high')
    expect(r.regression.map((g) => g.label)).toEqual(['자동 로그인', '비밀번호 재설정', '관리자 잠금 해제'])
    expect(r.infoRequest?.answer).toBeTruthy()
    // The requester can look at the change before it goes in.
    expect(r.work?.preview?.url).toMatch(/^https:\/\/preview\.example\.com\//)
    expect(r.work?.preview?.screenshots[0]?.url).toMatch(/^data:image\/svg\+xml/)
  })

  it('flags #1017 as delayed and lists #1029 as wanted this week', () => {
    const engine = new MockEngine(structuredClone(state), OPTS)
    const today = businessDate(NOW)
    expect(engine.isDelayed(byId(1017), today)).toBe(true)
    const summary = engine.dashboard(
      state.users.find((u) => u.role === 'executive')!,
      today.slice(0, 7),
      NOW,
    )
    expect(summary.attention.delayedRequestIds).toContain(1017)
    expect(summary.attention.infoNeeded).toBe(1)
    expect(summary.dueSoon.flatMap((r) => r.requestIds)).toEqual([1029])
  })

  it('finishes the live AI jobs shortly after seeding', () => {
    const engine = new MockEngine(structuredClone(state), OPTS)
    engine.tick(new Date(NOW.getTime() + 30_000), 'ko')
    expect(engine.state.requests.find((r) => r.id === 1025)?.status).toBe('code_review')
    // Without the scope check the report goes straight to the developer.
    expect(engine.state.requests.find((r) => r.id === 1027)?.status).toBe('review')
  })

  it('compares an unfinished month with the same span of the previous one', () => {
    const engine = new MockEngine(structuredClone(state), OPTS)
    const exec = state.users.find((u) => u.role === 'executive')!
    const today = businessDate(NOW) // 2026-11-02 at the head office, wherever the tests run
    const current = engine.dashboard(exec, today.slice(0, 7), NOW)
    const previous = engine.dashboard(exec, '2026-10', NOW)
    const sameSpan = state.requests.filter((r) => {
      const d = businessDate(r.createdAt)
      return d.startsWith('2026-10') && d.slice(8, 10) <= today.slice(8, 10)
    }).length
    expect(current.receivedPrevMonth).toBe(sameSpan)
    expect(current.receivedPrevMonth).toBeLessThan(previous.received)
  })
})
