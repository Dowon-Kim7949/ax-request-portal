/** Panels a requester acts on: answer questions, confirm the result, withdraw. */
import { Bot, Check, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { errorText } from '@/api/error-text'
import { useTransition } from '@/api/queries'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, Textarea } from '@/components/ui/field'
import { Sheet } from '@/components/ui/sheet'
import { requesterStatusOf, turnOf } from '@/domain/lifecycle'
import type { WorkRequest } from '@/domain/model'
import { cn } from '@/lib/cn'
import { PreviewImages, PreviewLink } from './preview-panels'

/** What is happening now, in one plain sentence, with a live indicator while the AI works. */
export function StatusExplainer({ request }: { request: WorkRequest }) {
  const { t } = useTranslation()
  const plain = requesterStatusOf(request.status)
  // The AI working, or the backend merging: nobody needs to act, something is moving.
  const aiNow = turnOf(request.status) === 'ai' || turnOf(request.status) === 'system'
  const text = plain === 'reviewing' && aiNow ? t('explain.reviewing_ai') : t(`explain.${plain}`)
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl px-4 py-3.5',
        aiNow
          ? 'bg-ai-50 text-ai-700'
          : request.status === 'rejected'
            ? 'bg-danger-50 text-danger-fg'
            : 'bg-brand-50 text-accent-strong',
      )}
      aria-live="polite"
    >
      {aiNow ? (
        <Bot className="mt-0.5 size-5 shrink-0 animate-pulse" aria-hidden />
      ) : (
        <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
      )}
      <div className="flex flex-col gap-1">
        <p className="text-[15px] font-semibold">{text}</p>
        {request.status === 'rejected' && request.rejectionReason ? (
          <p className="text-sm text-ink-700">
            <span className="font-semibold">{t('detail.rejectionReason')}: </span>
            {request.rejectionReason}
          </p>
        ) : null}
      </div>
    </div>
  )
}

export function InfoAnswerCard({ request }: { request: WorkRequest }) {
  const { t } = useTranslation()
  const [answer, setAnswer] = useState('')
  const transition = useTransition(request.id)
  const questions = request.infoRequest?.questions ?? []

  return (
    <Card className="ring-2 ring-warning-600/40">
      <CardHeader>
        <CardTitle>{t('detail.info.title')}</CardTitle>
      </CardHeader>
      <ol className="mb-4 flex list-decimal flex-col gap-1.5 pl-5 text-[15px]">
        {questions.map((q) => (
          <li key={q}>{q}</li>
        ))}
      </ol>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!answer.trim()) return
          transition.mutate(
            { event: 'provideInfo', answer: answer.trim() },
            {
              onSuccess: () => toast.success(t('detail.info.sent')),
              onError: (err) => toast.error(errorText(err, t('errors.generic'))),
            },
          )
        }}
      >
        <Field label={t('detail.info.answer')}>
          {(p) => (
            <Textarea
              {...p}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={t('detail.info.answerPlaceholder')}
            />
          )}
        </Field>
        <Button type="submit" size="lg" block loading={transition.isPending} disabled={!answer.trim()}>
          {t('detail.info.submit')}
        </Button>
      </form>
    </Card>
  )
}

/**
 * The requester's one decision: the developer has tested the change on its
 * preview; confirming puts it live, a problem sends it back to the developer.
 */
export function ConfirmResultCard({ request }: { request: WorkRequest }) {
  const { t } = useTranslation()
  const transition = useTransition(request.id)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [issueOpen, setIssueOpen] = useState(false)
  const [issueNote, setIssueNote] = useState('')
  const fail = (e: unknown) => toast.error(errorText(e, t('errors.generic')))

  const work = request.work
  const previewUrl = work?.preview?.url
  // The developer's words on approving: the latest approval on the timeline.
  const developerNote = request.timeline.findLast((e) => e.event === 'approveWork')?.note
  const passed = request.acceptanceCriteria.filter(
    (c) => request.verification.find((v) => v.criterionId === c.id)?.result === 'passed',
  )

  return (
    <Card className="ring-2 ring-brand-500/40" aria-labelledby="confirm-title">
      <CardHeader className="items-start">
        <div>
          <CardTitle id="confirm-title">{t('detail.confirm.title')}</CardTitle>
          <p className="mt-1 text-sm text-ink-500">{t('detail.confirm.lead')}</p>
        </div>
      </CardHeader>

      <div className="flex flex-col gap-3">
        {work?.summary ? (
          <div className="rounded-2xl p-3.5 ring-1 ring-line">
            <p className="mb-1 text-[13px] font-bold text-ink-600">{t('detail.confirm.summary')}</p>
            <p className="text-[15px]">{work.summary}</p>
          </div>
        ) : null}
        {passed.length ? (
          <div className="rounded-2xl p-3.5 ring-1 ring-line">
            <p className="mb-1.5 text-[13px] font-bold text-ink-600">{t('detail.confirm.tested')}</p>
            <ul className="flex flex-col gap-1 text-[15px]">
              {passed.map((c) => (
                <li key={c.id} className="flex items-start gap-1.5">
                  <Check className="mt-1 size-4 shrink-0 text-success-fg" aria-hidden />
                  {c.text}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {developerNote ? (
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-[15px] whitespace-pre-line">
            <span className="font-semibold text-ink-600">{t('detail.confirm.developerNote')}: </span>
            {developerNote}
          </p>
        ) : null}
        {work?.preview ? <PreviewImages preview={work.preview} /> : null}
        {previewUrl ? <PreviewLink url={previewUrl} label={t('detail.confirm.openPreview')} /> : null}
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
        <Button size="lg" className="sm:flex-1" onClick={() => setConfirmOpen(true)}>
          {t('detail.confirm.confirm')}
        </Button>
        <Button size="lg" variant="secondary" className="sm:flex-1" onClick={() => setIssueOpen(true)}>
          {t('detail.confirm.report')}
        </Button>
      </div>

      <Sheet
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('detail.confirm.confirmTitle')}
        description={t('detail.confirm.confirmBody')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              size="lg"
              className="flex-1"
              loading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  { event: 'confirmResult' },
                  {
                    onSuccess: () => {
                      setConfirmOpen(false)
                      toast.success(t('detail.confirm.confirmed'))
                    },
                    onError: fail,
                  },
                )
              }
            >
              {t('detail.confirm.confirmSubmit')}
            </Button>
          </>
        }
      />

      <Sheet
        open={issueOpen}
        onOpenChange={setIssueOpen}
        title={t('detail.confirm.report')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setIssueOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              size="lg"
              className="flex-1"
              disabled={!issueNote.trim()}
              loading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  { event: 'reportIssue', note: issueNote.trim() },
                  {
                    onSuccess: () => {
                      setIssueOpen(false)
                      setIssueNote('')
                      toast.success(t('detail.confirm.reported'))
                    },
                    onError: fail,
                  },
                )
              }
            >
              {t('common.submit')}
            </Button>
          </>
        }
      >
        <Field label={t('detail.confirm.reportNote')}>
          {(p) => (
            <Textarea
              {...p}
              placeholder={t('detail.confirm.reportPlaceholder')}
              value={issueNote}
              onChange={(e) => setIssueNote(e.target.value)}
            />
          )}
        </Field>
      </Sheet>
    </Card>
  )
}

export function CancelRequest({ request }: { request: WorkRequest }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const transition = useTransition(request.id)
  return (
    <>
      <Button variant="ghost" className="text-danger-fg hover:bg-danger-50" onClick={() => setOpen(true)}>
        {t('detail.cancel')}
      </Button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={t('detail.cancelTitle')}
        description={t('detail.cancelBody')}
        closeLabel={t('common.close')}
        footer={
          <>
            <Button variant="secondary" size="lg" className="flex-1" onClick={() => setOpen(false)}>
              {t('common.close')}
            </Button>
            <Button
              variant="danger"
              size="lg"
              className="flex-1"
              loading={transition.isPending}
              onClick={() =>
                transition.mutate(
                  { event: 'cancel', ...(reason.trim() ? { reason: reason.trim() } : {}) },
                  {
                    onSuccess: () => {
                      setOpen(false)
                      toast.success(t('detail.cancelled'))
                    },
                    onError: (e) => toast.error(errorText(e, t('errors.generic'))),
                  },
                )
              }
            >
              {t('detail.cancel')}
            </Button>
          </>
        }
      >
        <Field label={t('detail.cancelReason')}>
          {(p) => <Textarea {...p} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
      </Sheet>
    </>
  )
}
