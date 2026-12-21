/**
 * Server-side texts of the mock API: error messages and notifications.
 * A real backend does the same — it answers in the request's Accept-Language
 * (notifications in the recipient's language).
 */
export type ServerLanguage = 'ko' | 'en'

/** First supported language in an Accept-Language header; Korean otherwise. */
export function serverLanguage(header: string | null | undefined): ServerLanguage {
  for (const part of (header ?? '').split(',')) {
    const base = part.trim().split(';')[0]?.split('-')[0]?.toLowerCase()
    if (base === 'en' || base === 'ko') return base
  }
  return 'ko'
}

type Params = Record<string, string | number>
type Text = string | ((p: Params) => string)

/** Brand names are not translated. */
function providerName(provider: string | number | undefined): string {
  return provider === 'anthropic' ? 'Anthropic(Claude)' : provider === 'openai' ? 'OpenAI' : String(provider)
}

const ERRORS = {
  ko: {
    forbidden: '이 작업을 할 권한이 없습니다.',
    requestNotFound: (p) => `요청 #${p.id}을 찾을 수 없습니다.`,
    projectNotFound: '선택한 프로젝트를 찾을 수 없습니다.',
    repositoryNotFound: '저장소를 찾을 수 없거나 서버가 이 저장소에 접근할 수 없습니다.',
    unknownTarget: (p) => `알 수 없는 대상입니다: ${p.target}`,
    notYourStep: '이 단계에서 할 수 있는 작업이 아닙니다.',
    invalidTransition: '지금 단계에서는 할 수 없는 작업입니다.',
    needAllPassed: '모든 완료 기준이 미리보기에서 통과해야 승인할 수 있습니다.',
    assumptionsUnchecked: '보고서의 가정을 모두 확인해야 AI 작업을 시작할 수 있습니다.',
    scopeUnanswered: '골라야 할 항목에 모두 답해 주세요.',
    scopeRevisionsUsed:
      '다시 정리는 더 요청할 수 없습니다. 덧붙일 말을 적어 진행하거나 요청을 취소해 주세요.',
    requestBudgetExceeded: (p) =>
      `이 요청의 AI 비용이 요청당 한도(${Number(p.limit).toLocaleString('ko-KR')}원)에 도달해 AI 작업을 더 실행할 수 없습니다. 운영자가 한도를 올리거나 직접 처리해 주세요.`,
    operatorProvisioned: '운영자 계정은 서비스가 관리합니다. 여기서 만들거나 바꿀 수 없습니다.',
    providerNotConnected: (p) =>
      `${providerName(p.provider)}가 연결되어 있지 않습니다. 먼저 API 키를 등록해 주세요.`,
    modelNotPriced: (p) => `단가표에 없는 모델입니다: ${p.model}`,
    providerInUse: (p) =>
      `${providerName(p.provider)}를 쓰는 작업이나 프로젝트가 있어 연결을 끊을 수 없습니다. 먼저 다른 모델로 바꿔 주세요.`,
    modelInUse: (p) => `지금 쓰고 있는 모델(${p.model})은 단가표에서 뺄 수 없습니다.`,
    developerOnlyTest: '담당 개발자만 테스트 결과를 기록할 수 있습니다.',
    notTesting: '지금은 미리보기 테스트 단계가 아닙니다.',
    developerOnlyRegression: '담당 개발자만 기록할 수 있습니다.',
    requestClosed: '끝난 요청은 바꿀 수 없습니다.',
    attachmentNotFound: '첨부 파일을 찾을 수 없습니다. 첨부를 지우고 다시 올려 주세요.',
    draftNotFound: '임시 저장된 초안을 찾을 수 없습니다. 다른 기기에서 지웠거나 제출했을 수 있습니다.',
    draftLimit: (p) =>
      `임시 저장함이 가득 찼습니다(최대 ${p.limit}개). 다른 초안을 지우면 저장할 수 있습니다.`,
    draftConflict:
      '이 초안이 다른 곳에서 먼저 저장되었습니다. 저장된 내용을 불러오거나 이 화면 내용으로 다시 저장해 주세요.',
    emailTaken: '이미 등록된 이메일입니다.',
    userNotFound: '사용자를 찾을 수 없습니다.',
    teamNameTaken: '같은 이름의 팀이 이미 있습니다.',
    teamNotFound: '팀을 찾을 수 없습니다.',
    cannotChangeSelf: '자신의 역할이나 활성 상태는 바꿀 수 없습니다.',
    ownersMustBeDevelopers: '담당자는 개발자 또는 관리자여야 합니다.',
    notificationNotFound: '알림을 찾을 수 없습니다.',
    signInAgain: '다시 로그인해 주세요.',
    wrongCredentials: '이메일 또는 비밀번호가 맞지 않습니다.',
    setupLinkInvalid:
      '링크가 올바르지 않거나 이미 쓰였거나 만료되었습니다. 관리자에게 새 링크를 요청해 주세요.',
    setupLinkInactive: '비활성 사용자에게는 링크를 만들 수 없습니다. 먼저 활성화해 주세요.',
    notFound: '찾을 수 없습니다.',
    badQuery: '잘못된 조회 조건입니다.',
    checkInput: '입력값을 확인해 주세요.',
    pickFile: '파일을 선택해 주세요.',
    fileTooLarge: '10MB 이하 파일만 올릴 수 있습니다.',
    unknown: '알 수 없는 오류가 발생했습니다.',
  },
  en: {
    forbidden: 'You do not have permission to do this.',
    requestNotFound: (p) => `Request #${p.id} was not found.`,
    projectNotFound: 'The selected project was not found.',
    repositoryNotFound: 'The repository was not found, or the server cannot reach it.',
    unknownTarget: (p) => `Unknown screen: ${p.target}`,
    notYourStep: 'You cannot do this at this step.',
    invalidTransition: 'This is not possible at the current step.',
    needAllPassed: 'Every acceptance criterion must pass on the preview before you approve.',
    assumptionsUnchecked: 'Confirm every assumption in the report before the AI starts work.',
    scopeUnanswered: 'Answer every question first.',
    scopeRevisionsUsed: 'The scope cannot be summed up again. Go ahead with a note, or cancel the request.',
    requestBudgetExceeded: (p) =>
      `This request has used its per-request AI budget (₩${Number(p.limit).toLocaleString('en-US')}), so AI work cannot run again. Ask an operator to raise the limit, or handle it by hand.`,
    operatorProvisioned:
      'Operator accounts are managed by the service and cannot be created or changed here.',
    providerNotConnected: (p) => `${providerName(p.provider)} is not connected. Add its API key first.`,
    modelNotPriced: (p) => `This model is not in the price table: ${p.model}`,
    providerInUse: (p) =>
      `A task or project still uses ${providerName(p.provider)}, so it cannot be disconnected. Switch them to another model first.`,
    modelInUse: (p) => `A model in use (${p.model}) cannot be removed from the price table.`,
    developerOnlyTest: 'Only the responsible developer can record the test.',
    notTesting: 'The request is not being tested on its preview right now.',
    developerOnlyRegression: 'Only the responsible developer can record this.',
    requestClosed: 'This request is closed and can no longer be changed.',
    attachmentNotFound: 'An attachment was not found. Remove it and upload it again.',
    draftNotFound: 'The saved draft was not found. It may have been deleted or submitted on another device.',
    draftLimit: (p) => `Your saved drafts are full (up to ${p.limit}). Delete one to save another.`,
    draftConflict:
      'This draft was saved somewhere else in the meantime. Load the saved version, or save what is on this screen over it.',
    emailTaken: 'This email is already registered.',
    userNotFound: 'User not found.',
    teamNameTaken: 'A team with this name already exists.',
    teamNotFound: 'Team not found.',
    cannotChangeSelf: 'You cannot change your own role or status.',
    ownersMustBeDevelopers: 'Owners must be developers or admins.',
    notificationNotFound: 'Notification not found.',
    signInAgain: 'Please sign in again.',
    wrongCredentials: 'The email or password is incorrect.',
    setupLinkInvalid:
      'This link is not valid, was already used or has expired. Ask your admin for a new one.',
    setupLinkInactive: 'Activate this person before making a link.',
    notFound: 'Not found.',
    badQuery: 'The query parameters are invalid.',
    checkInput: 'Please check the input.',
    pickFile: 'Choose a file.',
    fileTooLarge: 'Files must be 10 MB or smaller.',
    unknown: 'An unexpected error occurred.',
  },
} satisfies Record<ServerLanguage, Record<string, Text>>

export type ErrorKey = keyof (typeof ERRORS)['ko']

export function errorText(lang: ServerLanguage, key: ErrorKey, params: Params = {}): string {
  const text: Text = ERRORS[lang][key]
  return typeof text === 'function' ? text(params) : text
}

/* ------------------------------------------------------------------ */
/* Notifications: stored as key + params, rendered when read           */
/* ------------------------------------------------------------------ */

const NOTIFICATIONS = {
  ko: {
    reportReady: { title: '구현 확인 보고서가 준비되었습니다', body: (p) => String(p.title) },
    scopeCheck: { title: '진행 범위를 확인해 주세요', body: (p) => String(p.title) },
    scopeApproved: { title: '요청자가 진행 범위를 확인했습니다', body: (p) => String(p.title) },
    infoNeeded: { title: '추가 정보가 필요합니다', body: (p) => String(p.questions) },
    requesterAnswered: { title: '요청자가 답변했습니다', body: '보고서를 다시 쓰고 있습니다.' },
    rejected: { title: '진행하지 않기로 했습니다', body: (p) => String(p.reason) },
    workStarted: { title: '작업을 시작했습니다', body: (p) => String(p.title) },
    workFinished: { title: 'AI 작업이 끝났습니다', body: '미리보기에서 완료 기준을 테스트해 주세요.' },
    pleaseCheck: {
      title: '결과를 확인해 주세요',
      body: (p) => `${p.title} — 개발자가 테스트를 마쳤습니다. 확인하시면 바로 운영에 반영됩니다.`,
    },
    issueReported: { title: '요청자가 문제를 알렸습니다', body: (p) => String(p.title) },
    releaseFailed: { title: '운영 반영에 실패했습니다', body: (p) => String(p.reason) },
    released: { title: '운영에 반영되었습니다', body: (p) => String(p.title) },
    cancelled: { title: '요청이 취소되었습니다', body: (p) => String(p.title) },
  },
  en: {
    reportReady: { title: 'Feasibility report is ready', body: (p) => String(p.title) },
    scopeCheck: { title: 'Please confirm the scope', body: (p) => String(p.title) },
    scopeApproved: { title: 'The requester confirmed the scope', body: (p) => String(p.title) },
    infoNeeded: { title: 'More information needed', body: (p) => String(p.questions) },
    requesterAnswered: { title: 'The requester answered', body: 'The report is being rewritten.' },
    rejected: { title: 'This request will not go ahead', body: (p) => String(p.reason) },
    workStarted: { title: 'Work has started', body: (p) => String(p.title) },
    workFinished: { title: 'AI work is done', body: 'Test the acceptance criteria on the preview.' },
    pleaseCheck: {
      title: 'Please check the result',
      body: (p) => `${p.title} — the developer has tested it. Once you confirm, it goes live.`,
    },
    issueReported: { title: 'The requester reported a problem', body: (p) => String(p.title) },
    releaseFailed: { title: 'The release failed', body: (p) => String(p.reason) },
    released: { title: 'It is live', body: (p) => String(p.title) },
    cancelled: { title: 'Request cancelled', body: (p) => String(p.title) },
  },
} satisfies Record<ServerLanguage, Record<string, { title: string; body: Text }>>

export type NotificationKey = keyof (typeof NOTIFICATIONS)['ko']

/** Why the backend did not merge: kept on the timeline and sent to the developers. */
export function mergeRefusal(lang: ServerLanguage, reason: 'moved' | 'missing'): string {
  if (reason === 'moved') {
    return lang === 'ko'
      ? '승인한 뒤 풀 리퀘스트에 새 커밋이 올라와 병합하지 않았습니다. 다시 테스트해 주세요.'
      : 'The pull request got new commits after the approval, so it was not merged. Test it again.'
  }
  return lang === 'ko' ? '병합할 풀 리퀘스트가 없습니다.' : 'There is no pull request to merge.'
}

export function renderNotification(
  lang: ServerLanguage,
  key: NotificationKey,
  params: Params,
  requestId?: number,
): { title: string; body: string } {
  const entry: { title: string; body: Text } = NOTIFICATIONS[lang][key]
  const body = typeof entry.body === 'function' ? entry.body(params) : entry.body
  return { title: requestId ? `[#${requestId}] ${entry.title}` : entry.title, body }
}
