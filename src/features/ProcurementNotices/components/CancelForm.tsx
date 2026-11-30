import React, { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import styles from '../ProcurementNoticesManager.module.scss';
import { useProcurementNoticesStore } from '@/store';
import { Button } from '@/components/common/Button';
import { Textarea } from '@/components/common/Form';
import { FormError } from '@/components/common/FormError';
import { splitSaveErrors } from '@/utils/apiErrors';
import type { ProcurementNotice } from '@/types';

interface CancelFormProps {
  notice: ProcurementNotice;
  onSaved: (notice: ProcurementNotice) => void;
  onCancel: () => void;
}

export const CancelForm: React.FC<CancelFormProps> = ({ notice, onSaved, onCancel }) => {
  const { cancelNotice } = useProcurementNoticesStore();
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ reason?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (reason.trim().length < 3) {
      setErrors({ reason: 'Укажите причину отмены' });
      return;
    }
    setSaving(true);
    const result = await cancelNotice(notice.id, reason.trim());
    setSaving(false);
    if (result.success && result.data) {
      onSaved(result.data);
      return;
    }
    const { fieldErrors, message } = splitSaveErrors(result, { reason: 'reason' });
    setErrors({ ...fieldErrors, form: message });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.alert} role="note">
        <TriangleAlert size={18} />
        <span>
          Объявление № {notice.id} останется на сайте с пометкой <strong>«Отменено»</strong> и причиной. Вернуть его
          нельзя, но можно опубликовать повторно.
        </span>
      </div>
      <Textarea
        label="Причина отмены"
        value={reason}
        onChange={(event) => {
          setReason(event.target.value);
          setErrors({});
        }}
        error={errors.reason}
        rows={3}
        maxLength={2000}
        required
        placeholder="Например: изменилась потребность в товаре"
      />
      <FormError message={errors.form} />
      <div className={styles.formActions}>
        <Button type="button" variant="outline" onClick={onCancel} className={styles.actionsStart}>
          Не отменять
        </Button>
        <Button type="submit" variant="danger" loading={saving}>
          Отменить закупку
        </Button>
      </div>
    </form>
  );
};
