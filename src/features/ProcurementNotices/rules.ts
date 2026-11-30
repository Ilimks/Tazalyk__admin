import type { StatusBadge } from '@/components/common/StatusBadge';
import { config } from '@/config';
import type {
  NoticeCategory,
  NoticeFilter,
  NoticeKind,
  NoticeStageKind,
  NoticeState,
  NoticeSubmission,
  ProcurementNotice,
} from '@/types';

type BadgeTone = React.ComponentProps<typeof StatusBadge>['status'];

export const KIND_LABELS: Record<NoticeKind, string> = {
  quotation: 'Запрос котировок',
  commercial: 'Запрос коммерческих предложений',
  tender: 'Конкурс',
  two_stage: 'Двухэтапный конкурс',
  auction: 'Аукцион',
};

export const CATEGORY_LABELS: Record<NoticeCategory, string> = {
  goods: 'Товары',
  works: 'Работы',
  services: 'Услуги',
};

export const SUBMISSION_LABELS: Record<NoticeSubmission, string> = {
  email: 'На e-mail',
  paper: 'В бумажном виде',
  email_paper: 'На e-mail или в бумажном виде',
};

export const STAGE_ORDER: NoticeStageKind[] = ['protocol', 'results', 'contract', 'execution'];

export const STAGE_LABELS: Record<NoticeStageKind, string> = {
  protocol: 'Протокол вскрытия',
  results: 'Итоги',
  contract: 'Договор',
  execution: 'Исполнение договора',
};

export const STAGE_HINTS: Record<NoticeStageKind, string> = {
  protocol: 'Протокол вскрытия конвертов или заявок: кто подал и с какой ценой',
  results: 'Кто победил и на какую сумму, или почему закупка не состоялась',
  contract: 'Заключённый договор: номер, поставщик, сумма',
  execution: 'Акт или справка о том, что договор исполнен',
};

export const STATE_LABELS: Record<NoticeState, string> = {
  draft: 'Черновик',
  accepting: 'Приём заявок',
  review: 'Требуются итоги',
  protocol: 'Требуются итоги',
  results: 'Итоги подведены',
  contract: 'Договор заключён',
  execution: 'Договор исполнен',
  republished: 'Опубликовано повторно',
  cancelled: 'Отменено',
};

export const STATE_BADGES: Record<NoticeState, BadgeTone> = {
  draft: 'pending',
  accepting: 'open',
  review: 'warning',
  protocol: 'warning',
  results: 'info',
  contract: 'info',
  execution: 'completed',
  republished: 'closed',
  cancelled: 'cancelled',
};

export const FILTERS: { value: NoticeFilter; label: string }[] = [
  { value: '', label: 'Все' },
  { value: 'open', label: 'Приём заявок' },
  { value: 'attention', label: 'Требуются итоги' },
  { value: 'closed', label: 'Срок истёк' },
  { value: 'draft', label: 'Черновики' },
  { value: 'cancelled', label: 'Отменённые' },
];

export const noticeUrl = (id: number) => `${config.siteUrl}/ru/procurement/${id}`;

export const isExpired = (notice: ProcurementNotice, now = Date.now()) => new Date(notice.deadline).getTime() <= now;

const hasStage = (notice: ProcurementNotice, kind: NoticeStageKind) =>
  notice.stages.some((stage) => stage.kind === kind);

export const editProblem = (notice: ProcurementNotice, now = Date.now()): string | null => {
  if (notice.status === 'cancelled') return 'Отменённое объявление менять нельзя';
  if (notice.status === 'published' && isExpired(notice, now)) {
    return 'Срок подачи заявок истёк — менять объявление нельзя';
  }
  return null;
};

export const cancelProblem = (notice: ProcurementNotice): string | null => {
  if (notice.status !== 'published') return 'Отменить можно только опубликованное объявление';
  if (hasStage(notice, 'contract')) return 'По объявлению заключён договор';
  return null;
};

export const republishProblem = (notice: ProcurementNotice, now = Date.now()): string | null => {
  if (notice.status === 'draft') return 'Черновик нельзя опубликовать повторно';
  if (notice.status === 'published' && !isExpired(notice, now)) return 'Срок подачи заявок ещё не истёк';
  if (hasStage(notice, 'contract')) return 'По объявлению уже заключён договор';
  if (notice.republished_as) return `Уже опубликовано повторно — № ${notice.republished_as}`;
  return null;
};

export const stageProblem = (notice: ProcurementNotice, kind: NoticeStageKind, now = Date.now()): string | null => {
  if (notice.status === 'draft') return 'Сначала опубликуйте объявление';
  if (notice.status === 'cancelled') return 'Объявление отменено';
  if (!isExpired(notice, now)) return 'Доступно после крайнего срока';
  if ((kind === 'contract' || kind === 'execution') && notice.republished_as) {
    return 'Объявление опубликовано повторно';
  }
  if (kind === 'contract' && !hasStage(notice, 'results')) return 'Сначала опубликуйте итоги';
  if (kind === 'execution' && !hasStage(notice, 'contract')) return 'Сначала опубликуйте договор';
  return null;
};

export const lastStage = (notice: ProcurementNotice): NoticeStageKind | null =>
  [...STAGE_ORDER].reverse().find((kind) => hasStage(notice, kind)) ?? null;

export const deleteProblem = (notice: ProcurementNotice, isAdmin: boolean): string | null =>
  notice.status === 'draft' || isAdmin ? null : 'Опубликованное объявление можно только отменить';
