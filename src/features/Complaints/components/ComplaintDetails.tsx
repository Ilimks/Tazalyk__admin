import React, { useState } from 'react';
import { Camera, ClipboardCheck, FileText, Mail, MapPin, Phone, Trash2, UserRound } from 'lucide-react';
import styles from '@/features/Orders/OrdersManager.module.scss';
import own from '../ComplaintsManager.module.scss';
import { useComplaintsStore } from '@/store';
import { useNotificationStore } from '@/store/notification.store';
import { Button } from '@/components/common/Button';
import { useModalDirty } from '@/components/common/Modal';
import { Select, Textarea } from '@/components/common/Form';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatters } from '@/utils/formatters';
import { ComplaintPhotos } from './ComplaintPhotos';
import { ComplaintReplies } from './ComplaintReplies';
import { DISTRICT_OPTIONS } from '@/config/districts';
import {
  APPEAL_TYPE_OPTIONS,
  COMPLAINT_STATUS_BADGES,
  COMPLAINT_STATUS_LABELS,
  COMPLAINT_STATUS_OPTIONS,
  COMPLAINT_TYPE_LABELS,
} from '../statuses';
import type { AppealType, Complaint, ComplaintStatus, ComplaintUpdate, DistrictId } from '@/types';

interface ComplaintDetailsProps {
  complaint: Complaint;
  allowEdit: boolean;
  allowDelete: boolean;
  onSaved: (complaint: Complaint) => void;
  onReplied: (complaint: Complaint) => void;
  onDelete: () => void;
  onClose: () => void;
}

const phoneHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

const formatDay = (value: string) => value.split('-').reverse().join('.');

const NO_DISTRICT = [{ value: '', label: 'Не указан' }, ...DISTRICT_OPTIONS];

const EDITABLE_FIELDS = ['status', 'appeal_type', 'district', 'manager_note'];

export const ComplaintDetails: React.FC<ComplaintDetailsProps> = ({
  complaint,
  allowEdit,
  allowDelete,
  onSaved,
  onReplied,
  onDelete,
  onClose,
}) => {
  const { updateComplaint } = useComplaintsStore();
  const { showNotification } = useNotificationStore();
  const setModalDirty = useModalDirty();
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [appealType, setAppealType] = useState<AppealType>(complaint.appeal_type);
  const [district, setDistrict] = useState<DistrictId | ''>(complaint.district || '');
  const [note, setNote] = useState(complaint.manager_note || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const photos = complaint.photos || [];
  const isDirty =
    status !== complaint.status ||
    appealType !== complaint.appeal_type ||
    district !== (complaint.district || '') ||
    note !== (complaint.manager_note || '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDirty) return;

    const changes: ComplaintUpdate = {};
    if (status !== complaint.status) changes.status = status;
    if (appealType !== complaint.appeal_type) changes.appeal_type = appealType;
    if (district !== (complaint.district || '')) changes.district = district;
    if (note !== (complaint.manager_note || '')) changes.manager_note = note;

    setSaving(true);
    const result = await updateComplaint(complaint.id, changes);
    setSaving(false);

    if (result.success && result.data) {
      onSaved(result.data);
      return;
    }
    const fieldErrors = result.fieldErrors || {};
    setErrors(fieldErrors);
    const other = Object.entries(fieldErrors)
      .filter(([field]) => !EDITABLE_FIELDS.includes(field))
      .map(([, text]) => text);
    showNotification([result.message, ...other].filter(Boolean).join(' '), 'error');
  };

  return (
    <form className={styles.details} onSubmit={handleSubmit}>
      <div className={styles.detailsHead}>
        <StatusBadge
          status={COMPLAINT_STATUS_BADGES[complaint.status] || 'info'}
          label={COMPLAINT_STATUS_LABELS[complaint.status] || complaint.status_label}
        />
        <span>
          Обращение № {complaint.number} · получено{' '}
          <time dateTime={complaint.created_at}>{formatters.datetime(complaint.created_at)}</time>
        </span>
      </div>

      <section className={styles.formSection}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <ClipboardCheck size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>Обработка</h4>
            <p className={styles.formSectionHint}>Статус, тип, район и заметка видны только сотрудникам</p>
          </div>
        </div>
        <div className={own.processing}>
          <Select
            label="Статус обращения"
            value={status}
            onChange={(e) => setStatus(e.target.value as ComplaintStatus)}
            options={COMPLAINT_STATUS_OPTIONS}
            error={errors.status}
            disabled={!allowEdit}
          />
          <Select
            label="Тип обращения"
            value={appealType}
            onChange={(e) => setAppealType(e.target.value as AppealType)}
            options={APPEAL_TYPE_OPTIONS}
            error={errors.appeal_type}
            disabled={!allowEdit}
          />
          <Select
            label="Район"
            value={district}
            onChange={(e) => setDistrict(e.target.value as DistrictId | '')}
            options={NO_DISTRICT}
            error={errors.district}
            disabled={!allowEdit}
          />
          <Textarea
            className={own.wide}
            label="Заметка сотрудника"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            error={errors.manager_note}
            rows={2}
            placeholder="Например: передали бригаде, вывоз в четверг утром"
            disabled={!allowEdit}
          />
        </div>
      </section>

      <div className={styles.infoGrid}>
        <section className={`${styles.formSection} ${own.wide}`}>
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <FileText size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 className={styles.formSectionTitle}>Обращение</h4>
            </div>
          </div>
          <div className={styles.infoList}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Тема обращения</span>
              <span className={styles.infoValue}>
                {complaint.type_label || COMPLAINT_TYPE_LABELS[complaint.complaint_type]}
              </span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Заголовок</span>
              <span className={styles.infoValue}>{complaint.subject}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Текст обращения</span>
              {complaint.description ? (
                <span className={styles.infoValue}>{complaint.description}</span>
              ) : (
                <span className={`${styles.infoValue} ${styles.muted}`}>Нет</span>
              )}
            </div>
            {photos.length === 0 && (
              <div className={styles.infoRow}>
                <span className={styles.infoLabel}>Фото</span>
                <span className={`${styles.infoValue} ${styles.muted}`}>Не приложены</span>
              </div>
            )}
          </div>
        </section>

        <section className={styles.formSection}>
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <UserRound size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 className={styles.formSectionTitle}>Заявитель</h4>
            </div>
          </div>
          <div className={styles.infoList}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>ФИО</span>
              <span className={styles.infoValue}>{complaint.full_name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Телефон</span>
              {complaint.phone ? (
                <a className={styles.contactLink} href={phoneHref(complaint.phone)}>
                  <Phone size={15} />
                  {complaint.phone}
                </a>
              ) : (
                <span className={`${styles.infoValue} ${styles.muted}`}>Не указан</span>
              )}
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Почта</span>
              {complaint.email ? (
                <a className={styles.contactLink} href={`mailto:${encodeURIComponent(complaint.email).replace('%40', '@')}`}>
                  <Mail size={15} />
                  {complaint.email}
                </a>
              ) : (
                <span className={`${styles.infoValue} ${styles.muted}`}>Не указана</span>
              )}
            </div>
          </div>
        </section>

        <section className={styles.formSection}>
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <MapPin size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 className={styles.formSectionTitle}>Происшествие</h4>
            </div>
          </div>
          <div className={styles.infoList}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Дата</span>
              {complaint.incident_date ? (
                <span className={styles.infoValue}>{formatDay(complaint.incident_date)}</span>
              ) : (
                <span className={`${styles.infoValue} ${styles.muted}`}>Не указана</span>
              )}
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>Место</span>
              {complaint.incident_location ? (
                <span className={styles.infoValue}>{complaint.incident_location}</span>
              ) : (
                <span className={`${styles.infoValue} ${styles.muted}`}>Не указано</span>
              )}
            </div>
          </div>
        </section>

        {photos.length > 0 && (
          <section className={`${styles.formSection} ${own.wide}`}>
            <div className={styles.formSectionHead}>
              <span className={styles.sectionIcon}>
                <Camera size={16} />
              </span>
              <div className={styles.formSectionText}>
                <h4 className={styles.formSectionTitle}>Фото · {photos.length}</h4>
                <p className={styles.formSectionHint}>Нажмите на фото, чтобы открыть крупно</p>
              </div>
            </div>
            <ComplaintPhotos complaintId={complaint.id} number={complaint.number} photos={photos} />
          </section>
        )}

        <ComplaintReplies
          complaint={complaint}
          allowEdit={allowEdit}
          onReplied={(updated) => {
            setStatus(updated.status);
            setModalDirty(
              note !== (updated.manager_note || '') ||
                appealType !== updated.appeal_type ||
                district !== (updated.district || ''),
            );
            onReplied(updated);
          }}
        />
      </div>

      <div className={styles.formActions}>
        {allowDelete && (
          <Button
            type="button"
            variant="outline"
            className={`${styles.actionsStart} ${styles.deleteButton}`}
            icon={<Trash2 />}
            onClick={onDelete}
            disabled={saving}
          >
            Удалить обращение
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
          Закрыть
        </Button>
        {allowEdit && (
          <Button type="submit" loading={saving} disabled={!isDirty}>
            Сохранить
          </Button>
        )}
      </div>
    </form>
  );
};
