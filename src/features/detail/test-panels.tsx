/**
 * The developer's test of the change on its preview: one row per acceptance
 * criterion, saved as it goes. Approving asks the requester to confirm, or,
 * on the developer's own request, confirms it too and puts it live.
 */
import { Check, Info, X } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { errorText } from '@/api/error-text'
import { useSaveVerification, useTransition } from '@/api/queries'
import { useCurrentUser } from '@/app/hooks'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Textarea } from '@/components/ui/field'
import { selfConfirms } from '@/domain/lifecycle'
import type { CriterionCheck, WorkRequest } from '@/domain/model'
import { cn } from '@/lib/cn'
import { PreviewLink } from './preview-panels'

type Result = CriterionCheck['result']

export function TestChecklistCard({ request }: { request: WorkRequest }) {
  const { t } = useTranslation()
  const user = useCurrentUser()
  const save = useSaveVerification(request.id)
  const transition = useTransition(request.id)
  const noteId = useId()
  const titleId = useId()
  const [checks, setChecks] = useState<CriterionCheck[]>(() =>
    request.acceptanceCriteria.map(
      (c) =>
        request.verification.find((v) => v.criterionId === c.id) ?? { criterionId: c.id, result: 'pending' },
    ),
  )
  const [note, setNote] = useState('')
  const own = selfConfirms(request, user.id)
  const previewUrl = request.work?.preview?.url

  const persist = (next: CriterionCheck[]) => {
    setChecks(next)
    save.mutate({ checks: next }, { onError: (e) => toast.error(errorText(e, t('errors.generic'))) })
  }
  const setResult = (id: string, result: Result) =>
    persist(
      checks.map((c) =>
        c.criterionId === id ? { ...c, result, ...(result === 'passed' ? { note: undefined } : {}) } : c,
      ),
    )
  const setFailNote = (id: string, text: string) =>
    setChecks(checks.map((c) => (c.criterionId === id ? { ...c, note: text } : c)))

  const done = checks.filter((c) => c.result !== 'pending').length
  const allPassed = checks.every((c) => c.result === 'passed')
  const anyFailed = checks.some((c) => c.result === 'failed')

  const approve = () =>
    transition.mutate(
      { event: 'approveWork', checks, ...(note.trim() ? { note: note.trim() } : {}) },
      {
        onSuccess: () => toast.success(t(own ? 'detail.test.approvedSelf' : 'detail.test.approved')),
        onError: (e) => toast.error(errorText(e, t('errors.generic'))),
      },
    )

  return (
    <Card className="ring-2 ring-brand-500/40" aria-labelledby={titleId}>
      <CardHeader className="items-start">
        <div>
          <CardTitle id={titleId}>{t('detail.test.title')}</CardTitle>
          <p className="mt-1 text-sm text-ink-500">{t(own ? 'detail.test.hintSelf' : 'detail.test.hint')}</p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-ink-600">
          {t('detail.test.progress', { done, total: checks.length })}
        </span>
      </CardHeader>

      <div className="mb-3">
        {previewUrl ? (
          <PreviewLink url={previewUrl} label={t('detail.preview.open')} />
        ) : (
          <p className="flex gap-1.5 text-[13px] leading-snug text-ink-500">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t('detail.test.noPreview')}
          </p>
        )}
      </div>

      <ol className="flex flex-col gap-3">
        {request.acceptanceCriteria.map((criterion, i) => {
          const check = checks.find((c) => c.criterionId === criterion.id)!
          return (
            <li key={criterion.id} className="rounded-2xl bg-muted/60 p-3.5 ring-1 ring-line">
              <p className="mb-3 flex gap-2 text-[15px] font-medium">
                <span className="text-ink-400">{i + 1}.</span>
                {criterion.text}
              </p>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label={criterion.text}>
                <button
                  type="button"
                  aria-pressed={check.result === 'passed'}
                  onClick={() => setResult(criterion.id, check.result === 'passed' ? 'pending' : 'passed')}
                  className={cn(
                    'flex h-12 items-center justify-center gap-1.5 rounded-xl text-[15px] font-bold ring-1 transition ring-inset',
                    check.result === 'passed'
                      ? 'bg-success-600 text-white ring-success-600'
                      : 'bg-surface text-ink-600 ring-field hover:bg-success-50',
                  )}
                >
                  <Check className="size-4.5" aria-hidden />
                  {t('detail.test.pass')}
                </button>
                <button
                  type="button"
                  aria-pressed={check.result === 'failed'}
                  onClick={() => setResult(criterion.id, check.result === 'failed' ? 'pending' : 'failed')}
                  className={cn(
                    'flex h-12 items-center justify-center gap-1.5 rounded-xl text-[15px] font-bold ring-1 transition ring-inset',
                    check.result === 'failed'
                      ? 'bg-danger-600 text-white ring-danger-600'
                      : 'bg-surface text-ink-600 ring-field hover:bg-danger-50',
                  )}
                >
                  <X className="size-4.5" aria-hidden />
                  {t('detail.test.fail')}
                </button>
              </div>
              {check.result === 'failed' ? (
                <Textarea
                  className="mt-2 min-h-20"
                  aria-label={t('detail.test.failNote')}
                  placeholder={t('detail.test.failNote')}
                  value={check.note ?? ''}
                  onChange={(e) => setFailNote(criterion.id, e.target.value)}
                  onBlur={() => persist(checks)}
                />
              ) : null}
            </li>
          )
        })}
      </ol>

      {own ? null : (
        <div className="mt-4">
          <Field label={t('detail.test.note')} optional optionalLabel={t('common.optional')}>
            {(p) => (
              <Textarea
                {...p}
                placeholder={t('detail.test.notePlaceholder')}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
        </div>
      )}

      <Button
        size="lg"
        block
        className="mt-4"
        disabled={!allPassed}
        aria-describedby={allPassed ? undefined : noteId}
        loading={transition.isPending && transition.variables?.event === 'approveWork'}
        onClick={approve}
      >
        {t(own ? 'detail.test.approveSelf' : 'detail.test.approve')}
      </Button>
      {allPassed ? null : (
        <p id={noteId} className="mt-2 text-center text-[13px] text-ink-500">
          {t(anyFailed ? 'detail.test.failedHint' : 'detail.test.needAllPassed')}
        </p>
      )}
    </Card>
  )
}
