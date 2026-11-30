import React, { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import styles from '../ProcurementNoticesManager.module.scss';
import { useProcurementNoticesStore } from '@/store';
import { Button } from '@/components/common/Button';
import { Textarea } from '@/components/common/Form';
import { FormError } from '@/components/common/FormError';
import { AttachmentsField } from '@/components/common/AttachmentsField';
import { splitSaveErrors } from '@/utils/apiErrors';
import { STAGE_HINTS, STAGE_LABELS } from '../rules';
import type { Attachment, NoticeStageKind, ProcurementNotice } from '@/types';

interface StageFormProps {
  notice: ProcurementNotice;
  kind: NoticeStageKind;
  onSaved: (notice: ProcurementNotice) => void;
  onCancel: () => void;
}

const NOTE_PLACEHOLDERS: Record<NoticeStageKind, string> = {
  protocol: 'Например: поступило 3 заявки — ОсОО «Свет», ИП Асанов, ОсОО «Авто-Сигнал»',
  results: 'Например: победитель — ОсОО «Свет», сумма 54 000 сом. Или: закупка не состоялась, заявок не было',
  contract: 'Например: договор № 15 от 12.12.2026 с ОсОО «Свет» на 54 000 сом',
  execution: 'Например: товар поставлен 20.12.2026, акт приёма-передачи подписан',
};

export const StageForm: React.FC<StageFormProps> = ({ notice, kind, onSaved, onCancel }) => {
  const { saveStage } = useProcurementNoticesStore();
  const existing = notice.stages.find((stage) => stage.kind === kind);
  const [note, setNote] = useState(existing?.note || '');
  const [attachments, setAttachments] = useState<Attachment[]>(existing?.attachments || []);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || uploading) return;
    if (!note.trim() && attachments.length === 0) {
      setErrors({ attachments: 'Прикрепите файл или напишите пояснение' });
      return;
    }
    setSaving(true);
    const result = await saveStage(notice.id, { kind, note: note.trim(), attachments });
    setSaving(false);
    if (result.success && result.data) {
      onSaved(result.data);
      return;
    }
    const { fieldErrors, message } = splitSaveErrors(result, { note: 'note', attachments: 'attachments' });
    setErrors({ ...fieldErrors, form: message });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <section className={styles.formSection}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <ClipboardCheck size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>{STAGE_LABELS[kind]}</h4>
            <p className={styles.formSectionHint}>{STAGE_HINTS[kind]}. Появится на странице закупки сразу после сохранения</p>
          </div>
        </div>
        <div className={styles.form}>
          <AttachmentsField
            section="procurement_notices"
            value={attachments}
            onChange={(files) => {
              setAttachments(files);
              setErrors((prev) => ({ ...prev, attachments: undefined }));
            }}
            onBusyChange={setUploading}
            error={errors.attachments}
          />
          <Textarea
            label="Пояснение"
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setErrors((prev) => ({ ...prev, attachments: undefined, note: undefined }));
            }}
            error={errors.note}
            rows={4}
            placeholder={NOTE_PLACEHOLDERS[kind]}
          />
        </div>
      </section>

      <FormError message={errors.form} />

      <div className={styles.formActions}>
        <Button type="button" variant="outline" onClick={onCancel} className={styles.actionsStart}>
          Назад
        </Button>
        <Button type="submit" loading={saving} disabled={uploading}>
          {existing ? 'Сохранить' : 'Опубликовать'}
        </Button>
      </div>
    </form>
  );
};
