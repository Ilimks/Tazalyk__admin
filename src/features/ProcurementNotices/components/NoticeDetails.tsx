import { Ban, Check, ExternalLink, FileText, ListChecks, Pencil, Repeat, Trash2, Undo2 } from 'lucide-react';
import styles from '../ProcurementNoticesManager.module.scss';
import { Button } from '@/components/common/Button';
import { StatusBadge } from '@/components/common/StatusBadge';
import { FileIcon } from '@/components/common/AttachmentsField';
import { formatBusinessDateTime } from '@/utils/date';
import {
  CATEGORY_LABELS,
  KIND_LABELS,
  STAGE_LABELS,
  STAGE_ORDER,
  STATE_BADGES,
  STATE_LABELS,
  SUBMISSION_LABELS,
  cancelProblem,
  deleteProblem,
  editProblem,
  lastStage,
  noticeUrl,
  republishProblem,
  stageProblem,
} from '../rules';
import type { Attachment, NoticeStageKind, ProcurementNotice } from '@/types';

interface NoticeDetailsProps {
  notice: ProcurementNotice;
  allowEdit: boolean;
  allowCreate: boolean;
  allowDelete: boolean;
  isAdmin: boolean;
  onEdit: () => void;
  onStage: (kind: NoticeStageKind) => void;
  onRemoveStage: (kind: NoticeStageKind) => void;
  onCancelNotice: () => void;
  onRepublish: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const FileList: React.FC<{ files: Attachment[] }> = ({ files }) => (
  <ul className={styles.fileLinks}>
    {files.map((file) => (
      <li key={file.url}>
        <a className={styles.fileLink} href={file.url} target="_blank" rel="noreferrer" title={file.name}>
          <FileIcon name={file.name} />
          <span>{file.name}</span>
        </a>
      </li>
    ))}
  </ul>
);

export const NoticeDetails: React.FC<NoticeDetailsProps> = ({
  notice,
  allowEdit,
  allowCreate,
  allowDelete,
  isAdmin,
  onEdit,
  onStage,
  onRemoveStage,
  onCancelNotice,
  onRepublish,
  onDelete,
  onClose,
}) => {
  const removable = lastStage(notice);
  const canEdit = allowEdit && !editProblem(notice);
  const canCancel = allowEdit && !cancelProblem(notice);
  const canRepublish = allowCreate && !republishProblem(notice);
  const canDelete = allowDelete && !deleteProblem(notice, isAdmin);

  return (
    <div className={styles.details}>
      <div className={styles.detailsHead}>
        <StatusBadge status={STATE_BADGES[notice.state]} label={STATE_LABELS[notice.state]} />
        <span>
          {notice.published_at
            ? `Опубликовано ${formatBusinessDateTime(notice.published_at)}`
            : 'Черновик — на сайте не виден'}
        </span>
        {notice.status !== 'draft' && (
          <a className={`${styles.contactLink} ${styles.siteLink}`} href={noticeUrl(notice.id)} target="_blank" rel="noreferrer">
            <ExternalLink size={15} />
            Открыть на сайте
          </a>
        )}
      </div>

      {notice.status === 'cancelled' && (
        <div className={styles.alert} role="note">
          <Ban size={18} />
          <span>
            <strong>Отменено {notice.cancelled_at ? formatBusinessDateTime(notice.cancelled_at) : ''}</strong>
            <span className={styles.reason}>{notice.cancel_reason}</span>
          </span>
        </div>
      )}

      {(notice.previous || notice.republished_as) && (
        <p className={styles.republishNote}>
          {notice.previous ? `Повтор объявления № ${notice.previous}. ` : ''}
          {notice.republished_as ? `Опубликовано повторно — № ${notice.republished_as}.` : ''}
        </p>
      )}

      <div className={styles.infoGrid}>
        <section className={`${styles.formSection} ${styles.wide}`}>
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <FileText size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 className={styles.formSectionTitle}>{notice.title}</h4>
            </div>
          </div>
          <div className={styles.noticeFacts}>
            <div className={styles.infoGrid}>
              <div className={styles.infoList}>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Тип объявления</span>
                  <span className={styles.infoValue}>{KIND_LABELS[notice.kind]}</span>
                </div>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Категория</span>
                  <span className={styles.infoValue}>{CATEGORY_LABELS[notice.category]}</span>
                </div>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Крайний срок</span>
                  <span className={styles.infoValue}>{formatBusinessDateTime(notice.deadline)}</span>
                </div>
              </div>
              <div className={styles.infoList}>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Способ подачи заявок</span>
                  <span className={styles.infoValue}>{SUBMISSION_LABELS[notice.submission]}</span>
                </div>
                <div className={styles.infoRow}>
                  <span className={styles.infoLabel}>Куда подавать и контакты</span>
                  <span className={styles.infoValue}>{notice.contacts}</span>
                </div>
              </div>
            </div>
            <div className={styles.infoList}>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Описание</span>
                <span className={styles.infoValue}>{notice.description}</span>
              </div>
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Файлы</span>
                {notice.attachments.length > 0 ? (
                  <FileList files={notice.attachments} />
                ) : (
                  <span className={`${styles.infoValue} ${styles.muted}`}>Не прикреплены</span>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className={`${styles.formSection} ${styles.wide}`} aria-labelledby="notice-stages">
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <ListChecks size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 id="notice-stages" className={styles.formSectionTitle}>
                Этапы закупки
              </h4>
              <p className={styles.formSectionHint}>Публикуются после крайнего срока и сразу видны на сайте</p>
            </div>
          </div>
          <ol className={styles.stages}>
            {STAGE_ORDER.map((kind, index) => {
              const stage = notice.stages.find((item) => item.kind === kind);
              const problem = stageProblem(notice, kind);
              return (
                <li key={kind} className={styles.stage}>
                  <span className={`${styles.stageMark} ${stage ? styles.stageMarkDone : ''}`} aria-hidden>
                    {stage ? <Check size={15} /> : index + 1}
                  </span>
                  <div className={styles.stageBody}>
                    <span className={styles.stageTitle}>{STAGE_LABELS[kind]}</span>
                    {stage ? (
                      <>
                        <span className={styles.stageMeta}>Опубликовано {formatBusinessDateTime(stage.published_at)}</span>
                        {stage.note && <span className={styles.stageNote}>{stage.note}</span>}
                        {stage.attachments.length > 0 && <FileList files={stage.attachments} />}
                      </>
                    ) : (
                      <span className={styles.stageMeta}>{problem || 'Ещё не опубликовано'}</span>
                    )}
                  </div>
                  {allowEdit && !problem && (
                    <div className={styles.stageActions}>
                      {stage && removable === kind && (
                        <Button type="button" size="sm" variant="outline" icon={<Undo2 size={15} />} onClick={() => onRemoveStage(kind)}>
                          Убрать
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant={stage ? 'outline' : 'primary'}
                        icon={stage ? <Pencil size={15} /> : undefined}
                        onClick={() => onStage(kind)}
                      >
                        {stage ? 'Изменить' : 'Опубликовать'}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      <div className={styles.formActions}>
        {canDelete && (
          <Button
            type="button"
            variant="outline"
            className={`${styles.actionsStart} ${styles.deleteButton}`}
            icon={<Trash2 size={16} />}
            onClick={onDelete}
          >
            Удалить
          </Button>
        )}
        {!canDelete && (
          <Button type="button" variant="outline" className={styles.actionsStart} onClick={onClose}>
            Закрыть
          </Button>
        )}
        {canCancel && (
          <Button type="button" variant="outline" icon={<Ban size={16} />} onClick={onCancelNotice}>
            Отменить закупку
          </Button>
        )}
        {canRepublish && (
          <Button type="button" variant="outline" icon={<Repeat size={16} />} onClick={onRepublish}>
            Опубликовать повторно
          </Button>
        )}
        {canEdit && (
          <Button type="button" icon={<Pencil size={16} />} onClick={onEdit}>
            Редактировать
          </Button>
        )}
      </div>
    </div>
  );
};
