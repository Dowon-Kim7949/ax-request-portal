/**
 * The optional scope check (off by default; on in these tests): the requester
 * answers the AI's choices before the report goes to the developer.
 */
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import '@/i18n'
import { call } from '@/api/client'
import { api } from '@/api/contract'
import { createTestApi } from '@/test/mock-api'
import { signInAs, testQueryClient } from '@/test/session'
import { ScopeCheckCard } from './scope-panels'

const t = createTestApi()

beforeAll(() => t.server.listen({ onUnhandledFrame: 'error' }))
beforeEach(async () => {
  await signInAs('u-kim') // #1028's requester
})
afterEach(() => t.server.resetHandlers())
afterAll(() => t.server.close())

describe('the scope check', () => {
  it('asks for every choice before going ahead, then hands the report to the developer', async () => {
    const user = userEvent.setup()
    const request = await call(api.getRequest, { params: { id: 1028 } })
    expect(request.status).toBe('scope_check')
    render(
      <QueryClientProvider client={testQueryClient()}>
        <MemoryRouter>
          <ScopeCheckCard request={request} />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(screen.getByRole('heading', { name: '이렇게 진행해도 될까요?' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '이번에 바꾸지 않는 것' })).toBeInTheDocument()

    // Going ahead without the choices points at what is missing instead of a dead button.
    await user.click(screen.getByRole('button', { name: '이대로 진행해 주세요' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('골라야 할 항목이 2개 남았어요.')

    await user.click(screen.getByRole('radio', { name: '목록에 없는 새 화면이에요' }))
    await user.click(screen.getByRole('radio', { name: /아니요, 요청한 화면만/ }))
    await user.type(screen.getByLabelText(/덧붙일 말/), '배너는 다음 달에 따로 요청할게요.')
    await user.click(screen.getByRole('button', { name: '이대로 진행해 주세요' }))

    await waitFor(async () => {
      const stored = await call(api.getRequest, { params: { id: 1028 } })
      expect(stored.status).toBe('review')
      expect(stored.scope?.decision?.note).toBe('배너는 다음 달에 따로 요청할게요.')
    })
  })
})
