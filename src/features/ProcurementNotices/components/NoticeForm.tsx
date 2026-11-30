import React, { useState } from 'react';
import { Megaphone, Paperclip, Send } from 'lucide-react';
import styles from '../ProcurementNoticesManager.module.scss';
import { useProcurementNoticesStore } from '@/store';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/common/Form';
import { FormError } from '@/components/common/FormError';
import { AttachmentsField } from '@/components/common/AttachmentsField';
import { fromBusinessInput, toBusinessInput } from '@/utils/date';
import { splitSaveErrors } from '@/utils/apiErrors';
import { CATEGORY_LABELS, KIND_LABELS, SUBMISSION_LABELS } from '../rules';
import type {
  Attachment,
  NoticeCategory,
  NoticeKind,
  NoticeSubmission,
  ProcurementNotice,
  ProcurementNoticeInput,
} from '@/types';

export type NoticeFormMode = 'create' | 'edit' | 'republish';

interface NoticeFormProps {
  mode: NoticeFormMode;
  notice?: ProcurementNotice;
  defaultContacts?: string;
  onSaved: (notice: ProcurementNotice, published: boolean) => void;
  onCancel: () => void;
}

interface FormState {
  title: string;
  kind: NoticeKind | '';
  category: NoticeCategory | '';
  deadline: string;
  description: string;
  submission: NoticeSubmission | '';
  contacts: string;
  attachments: Attachment[];
}

type Field = keyof FormState | 'form';

const FIELDS: Record<string, Field> = {
  title: 'title',
  kind: 'kind',
  category: 'category',
  deadline: 'deadline',
  description: 'description',
  submission: 'submission',
  contacts: 'contacts',
  attachments: 'attachments',
};

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

const toFormState = (mode: NoticeFormMode, notice?: ProcurementNotice, defaultContacts = ''): FormState => ({
  title: notice?.title || '',
  kind: notice?.kind || '',
  category: notice?.category || '',
  deadline: notice && mode === 'edit' ? toBusinessInput(notice.deadline) : '',
  description: notice?.description || '',
  submission: notice?.submission || '',
  contacts: notice?.contacts || defaultContacts,
  attachments: notice?.attachments || [],
});

const validate = (data: FormState, publishing: boolean): Partial<Record<Field, string>> => {
  const problems: Partial<Record<Field, string>> = {};
  if (!data.title.trim()) problems.title = 'Введите тему объявления';
  if (!data.kind) problems.kind = 'Выберите тип объявления';
  if (!data.category) problems.category = 'Выберите категорию';
  if (!data.deadline) problems.deadline = 'Укажите крайний срок';
  else if (publishing && new Date(fromBusinessInput(data.deadline)).getTime() <= Date.now()) {
    problems.deadline = 'Срок уже прошёл — укажите дату и время в будущем';
  }
  if (!data.description.trim()) problems.description = 'Опишите, что закупается';
  if (!data.submission) problems.submission = 'Выберите способ подачи заявок';
  if (!data.contacts.trim()) problems.contacts = 'Укажите, куда подавать заявки';
  return problems;
};

export const NoticeForm: React.FC<NoticeFormProps> = ({ mode, notice, defaultContacts, onSaved, onCancel }) => {
  const { saveNotice } = useProcurementNoticesStore();
  const [formData, setFormData] = useState<FormState>(() => toFormState(mode, notice, defaultContacts));
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saving, setSaving] = useState<'draft' | 'published' | null>(null);
  const [uploading, setUploading] = useState(false);

  const isPublished = mode === 'edit' && notice?.status === 'published';

  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const submit = async (status: 'draft' | 'published') => {
    if (uploading || saving) return;
    const problems = validate(formData, status === 'published');
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;

    const payload: ProcurementNoticeInput = {
      title: formData.title.trim(),
      kind: formData.kind as NoticeKind,
      category: formData.category as NoticeCategory,
      deadline: fromBusinessInput(formData.deadline),
      description: formData.description.trim(),
      submission: formData.submission as NoticeSubmission,
      contacts: formData.contacts.trim(),
      attachments: formData.attachments,
      status,
      previous: mode === 'republish' ? notice?.id ?? null : notice?.previous ?? null,
    };

    setSaving(status);
    const result = await saveNotice(payload, mode === 'edit' ? notice?.id : undefined);
    setSaving(null);
    if (result.success && result.data) {
      onSaved(result.data, status === 'published');
      return;
    }
    const { fieldErrors, message } = splitSaveErrors(result, FIELDS);
    setErrors({ ...fieldErrors, form: message });
  };

  const publishLabel = isPublished ? 'Сохранить изменения' : mode === 'republish' ? 'Опубликовать повторно' : 'Опубликовать';

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit('published');
      }}
    >
      {mode === 'republish' && notice && (
        <p className={styles.republishNote}>
          Новое объявление получит свой номер. На странице № {notice.id} появится ссылка на него.
        </p>
      )}

      <section className={styles.formSection}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <Megaphone size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>Объявление</h4>
            <p className={styles.formSectionHint}>Всё, что увидят поставщики на странице закупки</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <Input
            className={styles.formGridFull}
            label="Тема / название объявления"
            value={formData.title}
            onChange={(event) => setField('title', event.target.value)}
            error={errors.title}
            required
            maxLength={500}
            placeholder="Например, Запрос коммерческих предложений на закупку проблесковых маячков"
          />
          <Select
            label="Тип объявления"
            value={formData.kind}
            onChange={(event) => setField('kind', event.target.value as NoticeKind)}
            options={options(KIND_LABELS)}
            placeholder="Выберите тип"
            error={errors.kind}
            required
          />
          <Select
            label="Категория"
            value={formData.category}
            onChange={(event) => setField('category', event.target.value as NoticeCategory)}
            options={options(CATEGORY_LABELS)}
            placeholder="Выберите категорию"
            error={errors.category}
            required
          />
          <Input
            label="Крайний срок подачи заявок"
            type="datetime-local"
            value={formData.deadline}
            onChange={(event) => setField('deadline', event.target.value)}
            error={errors.deadline}
            hint="Время по Бишкеку"
            required
          />
          <Select
            label="Способ подачи заявок"
            value={formData.submission}
            onChange={(event) => setField('submission', event.target.value as NoticeSubmission)}
            options={options(SUBMISSION_LABELS)}
            placeholder="Выберите способ"
            error={errors.submission}
            required
          />
          <Textarea
            className={styles.formGridFull}
            label="Описание объявления"
            value={formData.description}
            onChange={(event) => setField('description', event.target.value)}
            error={errors.description}
            hint="Каждый пункт с новой строки — на сайте это будет список"
            rows={7}
            required
            placeholder="Что закупается, количество, требования к товару и поставщику, условия оплаты и поставки"
          />
          <Textarea
            className={styles.formGridFull}
            label="Куда подавать заявки и контакты"
            value={formData.contacts}
            onChange={(event) => setField('contacts', event.target.value)}
            error={errors.contacts}
            rows={3}
            required
            placeholder="E-mail для заявок, адрес и кабинет, телефон и имя ответственного"
          />
        </div>
      </section>

      <section className={`${styles.formSection} ${styles.formSectionPadded}`}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <Paperclip size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>Прикреплённые файлы</h4>
            <p className={styles.formSectionHint}>Техническое задание, конкурсная документация, формы заявки</p>
          </div>
        </div>
        <AttachmentsField
          section="procurement_notices"
          value={formData.attachments}
          onChange={(files) => setField('attachments', files)}
          onBusyChange={setUploading}
          error={errors.attachments}
          emptyTitle="Нажмите или перетащите файлы сюда"
        />
      </section>

      <FormError message={errors.form} />

      <div className={styles.formActions}>
        <Button type="button" variant="outline" onClick={onCancel} className={styles.actionsStart}>
          Отмена
        </Button>
        {!isPublished && (
          <Button
            type="button"
            variant="outline"
            onClick={() => submit('draft')}
            loading={saving === 'draft'}
            disabled={uploading || saving !== null}
          >
            Сохранить черновик
          </Button>
        )}
        <Button
          type="submit"
          icon={isPublished ? undefined : <Send size={16} />}
          loading={saving === 'published'}
          disabled={uploading || saving !== null}
        >
          {publishLabel}
        </Button>
      </div>
    </form>
  );
};
