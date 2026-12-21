/**
 * The default flow, through the real client: the scope check is off, so
 * people act three times — the developer approves the work, tests it on the
 * preview, and the requester confirms, which puts it live. On a developer's
 * own request the test is the last human step.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { call, configureClient } from '../api/client'
import { api } from '../api/contract'
import type { RequestDraft } from '../domain/model'
import { createTestApi } from '../test/mock-api'
import { DEMO_PASSWORD } from './seed'

const t = createTestApi(new Date('2026-11-02T01:00:00.000Z'), { scopeCheck: false })
let token: string | null = null
configureClient({ getToken: () => token, onUnauthorized: () => {} })

beforeAll(() => t.server.listen({ onUnhandledFrame: 'error' }))
afterAll(() => t.server.close())
beforeEach(() => {
  token = null
})

async function loginAs(email: string) {
  token = (await call(api.login, { body: { email, password: DEMO_PASSWORD } })).token
}

const draft: RequestDraft = {
  projectId: 'p-portal',
  type: 'change',
  title: '공지사항 검색 추가',
  targetIds: ['t-notice'],
  currentBehavior: '공지가 많아 찾기 어렵다',
  desiredBehavior: '제목으로 공지를 검색한다',
  acceptanceCriteria: [{ text: '검색어를 입력하면 제목에 그 단어가 있는 공지만 보인다' }],
  attachmentIds: [],
}

/** Every event a person sent, in order. */
const peopleSteps = (timeline: Array<{ actor: { type: string }; event: string }>) =>
  timeline.filter((e) => e.actor.type === 'user' && e.event !== 'created').map((e) => e.event)

describe('the default flow', () => {
  it('goes from request to live with three human steps', async () => {
    await loginAs('planner@example.com')
    const { id } = await call(api.createRequest, { body: draft })
    t.advance(6)
    // No scope to confirm: the report goes straight to the developer.
    expect((await call(api.getRequest, { params: { id } })).status).toBe('review')

    await loginAs('dev1@example.com')
    await call(api.transitionRequest, { params: { id }, body: { event: 'runWork' } })
    t.advance(20)
    await call(api.transitionRequest, {
      params: { id },
      body: { event: 'approveWork', checks: [{ criterionId: 'c1', result: 'passed' }] },
    })

    await loginAs('planner@example.com')
    await call(api.transitionRequest, { params: { id }, body: { event: 'confirmResult' } })
    t.advance(3)
    const done = await call(api.getRequest, { params: { id } })
    expect(done.status).toBe('done')
    expect(peopleSteps(done.timeline)).toEqual(['runWork', 'approveWork', 'confirmResult'])
  })

  it("puts a developer's own request live when they approve it", async () => {
    await loginAs('dev1@example.com')
    const { id } = await call(api.createRequest, { body: draft })
    t.advance(6)
    await call(api.transitionRequest, { params: { id }, body: { event: 'runWork' } })
    t.advance(20)
    const approved = await call(api.transitionRequest, {
      params: { id },
      body: { event: 'approveWork', checks: [{ criterionId: 'c1', result: 'passed' }] },
    })
    expect(approved.status).toBe('releasing')
    expect(approved.timeline.slice(-2).map((e) => `${e.event}:${e.from}>${e.to}`)).toEqual([
      'approveWork:code_review>verification',
      'confirmResult:verification>releasing',
    ])
    // Nobody else to ask, so nobody is asked.
    expect((await call(api.listNotifications)).map((n) => n.title)).not.toContain(
      `[#${id}] 결과를 확인해 주세요`,
    )

    t.advance(3)
    const done = await call(api.getRequest, { params: { id } })
    expect(done.status).toBe('done')
    expect(peopleSteps(done.timeline)).toEqual(['runWork', 'approveWork', 'confirmResult'])
  })
})
