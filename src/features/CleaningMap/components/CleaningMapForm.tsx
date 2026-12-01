import React, { useEffect, useState } from 'react';
import { Languages, MapPinned, Route, Trash2 } from 'lucide-react';
import styles from '../CleaningMap.module.scss';
import { useCleaningMapStore } from '@/store';
import { Button } from '@/components/common/Button';
import { useModalDirty } from '@/components/common/Modal';
import { Input, Select } from '@/components/common/Form';
import { FormError } from '@/components/common/FormError';
import { DISTRICT_OPTIONS } from '@/config/districts';
import { splitSaveErrors } from '@/utils/apiErrors';
import { MAP_KIND_OPTIONS, MAP_STATUS_OPTIONS, MAX_POINTS, districtAt } from '../rules';
import { MapEditor } from './MapEditor';
import type {
  CleaningMapItem,
  CleaningMapItemInput,
  CleaningMapKind,
  CleaningMapStatus,
  DistrictId,
  MapPoint,
} from '@/types';

interface CleaningMapFormProps {
  item?: CleaningMapItem;
  readOnly: boolean;
  allowDelete: boolean;
  onSaved: (item: CleaningMapItem, created: boolean) => void;
  onDelete: () => void;
  onCancel: () => void;
}

interface FormState {
  kind: CleaningMapKind;
  name: string;
  name_ky: string;
  district: DistrictId | '';
  status: CleaningMapStatus;
  note: string;
  note_ky: string;
  points: MapPoint[];
}

type Field = keyof FormState | 'form';

const FIELDS: Record<string, Field> = {
  kind: 'kind',
  name: 'name',
  name_ky: 'name_ky',
  district: 'district',
  status: 'status',
  note: 'note',
  note_ky: 'note_ky',
  points: 'points',
};

const toFormState = (item?: CleaningMapItem): FormState => ({
  kind: item?.kind || 'street',
  name: item?.name || '',
  name_ky: item?.name_ky || '',
  district: item?.district || '',
  status: item?.status || 'planned',
  note: item?.note || '',
  note_ky: item?.note_ky || '',
  points: item?.points || [],
});

const validate = (data: FormState): Partial<Record<Field, string>> => {
  const problems: Partial<Record<Field, string>> = {};
  if (!data.name.trim()) problems.name = 'Введите название улицы или маршрута';
  if (!data.district) problems.district = 'Выберите район';
  if (data.points.length < 2) problems.points = 'Нарисуйте линию на карте: нужно хотя бы две точки';
  if (data.points.length > MAX_POINTS) problems.points = `Слишком много точек: не больше ${MAX_POINTS}`;
  return problems;
};

export const CleaningMapForm: React.FC<CleaningMapFormProps> = ({
  item,
  readOnly,
  allowDelete,
  onSaved,
  onDelete,
  onCancel,
}) => {
  const { saveItem, districts, items } = useCleaningMapStore();
  const setModalDirty = useModalDirty();
  const [initial] = useState(() => toFormState(item));
  const [formData, setFormData] = useState<FormState>(initial);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saving, setSaving] = useState(false);
  const [districtTouched, setDistrictTouched] = useState(Boolean(item));

  const dirty = JSON.stringify(formData) !== JSON.stringify(initial);

  useEffect(() => {
    setModalDirty(dirty);
  }, [dirty, setModalDirty]);

  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const changePoints = (points: MapPoint[]) => {
    setFormData((prev) => {
      const found = !districtTouched && points.length > 0 ? districtAt(points[0], districts) : null;
      return { ...prev, points, district: found || prev.district };
    });
    if (errors.points) setErrors((prev) => ({ ...prev, points: undefined }));
    if (errors.district && !districtTouched) setErrors((prev) => ({ ...prev, district: undefined }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || readOnly) return;
    const problems = validate(formData);
    setErrors(problems);
    if (Object.keys(problems).length > 0) return;

    const payload: CleaningMapItemInput = {
      kind: formData.kind,
      name: formData.name.trim(),
      name_ky: formData.name_ky.trim(),
      district: formData.district as DistrictId,
      status: formData.status,
      note: formData.note.trim(),
      note_ky: formData.note_ky.trim(),
      points: formData.points,
    };

    setSaving(true);
    const result = await saveItem(payload, item?.id);
    setSaving(false);
    if (result.success && result.data) {
      setModalDirty(false);
      onSaved(result.data, !item);
      return;
    }
    const { fieldErrors, message } = splitSaveErrors(result, FIELDS);
    setErrors({ ...fieldErrors, form: message });
  };

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <fieldset className={styles.fieldset} disabled={readOnly}>
      <section className={styles.formSection}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <MapPinned size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>Что убирают</h4>
            <p className={styles.formSectionHint}>Так это увидят жители на карте санитарной очистки</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <Input
            className={styles.formGridFull}
            label="Название"
            value={formData.name}
            onChange={(event) => setField('name', event.target.value)}
            error={errors.name}
            required
            maxLength={200}
            placeholder="Например, проспект Чуй (от ул. Панфилова до ул. Абдрахманова)"
          />
          <Select
            label="Вид"
            value={formData.kind}
            onChange={(event) => setField('kind', event.target.value as CleaningMapKind)}
            options={MAP_KIND_OPTIONS}
            error={errors.kind}
          />
          <Select
            label="Статус работ"
            value={formData.status}
            onChange={(event) => setField('status', event.target.value as CleaningMapStatus)}
            options={MAP_STATUS_OPTIONS}
            error={errors.status}
          />
          <Select
            label="Район"
            value={formData.district}
            onChange={(event) => {
              setDistrictTouched(true);
              setField('district', event.target.value as DistrictId);
            }}
            options={DISTRICT_OPTIONS}
            placeholder="Подставится по первой точке"
            error={errors.district}
            required
          />
          <Input
            label="Примечание"
            value={formData.note}
            onChange={(event) => setField('note', event.target.value)}
            error={errors.note}
            maxLength={300}
            placeholder="Например, уборка ежедневно 6:00–9:00"
          />
        </div>
      </section>

      <section className={styles.formSection}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <Route size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>Линия на карте</h4>
            <p className={styles.formSectionHint}>
              Улица — сплошная линия, маршрут уборки — пунктир, цвет — по району
            </p>
          </div>
        </div>
        <MapEditor
          districts={districts}
          others={items.filter((other) => other.id !== item?.id)}
          points={formData.points}
          kind={formData.kind}
          district={formData.district}
          error={errors.points}
          readOnly={readOnly}
          onChange={changePoints}
        />
      </section>

      <section className={styles.formSection}>
        <div className={styles.formSectionHead}>
          <span className={styles.sectionIcon}>
            <Languages size={16} />
          </span>
          <div className={styles.formSectionText}>
            <h4 className={styles.formSectionTitle}>Кыргызча</h4>
            <p className={styles.formSectionHint}>Необязательно: если пусто, на кыргызской версии сайта будет русский текст</p>
          </div>
        </div>
        <div className={styles.formGrid}>
          <Input
            label="Аталышы"
            value={formData.name_ky}
            onChange={(event) => setField('name_ky', event.target.value)}
            error={errors.name_ky}
            maxLength={200}
            placeholder="Мисалы, Чүй проспекти"
          />
          <Input
            label="Эскертүү"
            value={formData.note_ky}
            onChange={(event) => setField('note_ky', event.target.value)}
            error={errors.note_ky}
            maxLength={300}
          />
        </div>
      </section>

      </fieldset>

      <FormError message={errors.form} />

      <div className={styles.formActions}>
        {item && allowDelete && (
          <Button
            type="button"
            variant="outline"
            className={`${styles.actionsStart} ${styles.deleteButton}`}
            icon={<Trash2 />}
            onClick={onDelete}
            disabled={saving}
          >
            Удалить
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          {readOnly ? 'Закрыть' : 'Отмена'}
        </Button>
        {!readOnly && (
          <Button type="submit" loading={saving}>
            {item ? 'Сохранить' : 'Добавить на карту'}
          </Button>
        )}
      </div>
    </form>
  );
};
