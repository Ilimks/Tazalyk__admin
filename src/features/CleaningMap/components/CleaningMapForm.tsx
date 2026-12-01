import React, { useEffect, useState } from 'react';
import { CalendarClock, Languages, MapPinned, Route, Trash2 } from 'lucide-react';
import styles from '../CleaningMap.module.scss';
import { useCleaningMapStore } from '@/store';
import { Button } from '@/components/common/Button';
import { useModalDirty } from '@/components/common/Modal';
import { Input, Select } from '@/components/common/Form';
import { FormError } from '@/components/common/FormError';
import { DISTRICT_OPTIONS } from '@/config/districts';
import { splitSaveErrors } from '@/utils/apiErrors';
import { MAP_KIND_OPTIONS, MAP_STATUS_OPTIONS, MAX_POINTS, districtAt, roundPoint } from '../rules';
import { useLineHistory } from '../useLineHistory';
import { MapEditor } from './MapEditor';
import { StreetSearch } from './StreetSearch';
import type {
  CleaningMapItem,
  CleaningMapItemInput,
  CleaningMapKind,
  CleaningMapStatus,
  DistrictId,
  MapPoint,
  StreetMatch,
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
  schedule: string;
  schedule_ky: string;
  starts_on: string;
  ends_on: string;
}

type Field = keyof FormState | 'points' | 'form';

const FIELDS: Record<string, Field> = {
  kind: 'kind',
  name: 'name',
  name_ky: 'name_ky',
  district: 'district',
  status: 'status',
  note: 'note',
  note_ky: 'note_ky',
  schedule: 'schedule',
  schedule_ky: 'schedule_ky',
  starts_on: 'starts_on',
  ends_on: 'ends_on',
  points: 'points',
};

const STEPS = [
  'Найдите улицу поиском или приблизьте карту колёсиком мыши.',
  'Нажмите на подсвеченную улицу — линия построится сама. Или ставьте точки щелчками по карте вдоль улицы.',
  'Точки можно перетаскивать, «+» между точками добавляет новую, правая кнопка мыши (на телефоне — долгое нажатие) убирает точку. Ошиблись — «Отменить» или Ctrl+Z.',
  'Выберите статус работ и нажмите «Сохранить» — на сайте линия появится сразу.',
];

const toFormState = (item?: CleaningMapItem): FormState => ({
  kind: item?.kind || 'street',
  name: item?.name || '',
  name_ky: item?.name_ky || '',
  district: item?.district || '',
  status: item?.status || 'planned',
  note: item?.note || '',
  note_ky: item?.note_ky || '',
  schedule: item?.schedule || '',
  schedule_ky: item?.schedule_ky || '',
  starts_on: item?.starts_on || '',
  ends_on: item?.ends_on || '',
});

const validate = (data: FormState, points: MapPoint[]): Partial<Record<Field, string>> => {
  const problems: Partial<Record<Field, string>> = {};
  if (!data.name.trim()) problems.name = 'Введите название улицы или маршрута';
  if (!data.district) problems.district = 'Выберите район';
  if (points.length < 2) problems.points = 'Нарисуйте линию на карте: нужно хотя бы две точки';
  if (points.length > MAX_POINTS) problems.points = `Слишком много точек: не больше ${MAX_POINTS}`;
  if (data.starts_on && data.ends_on && data.ends_on < data.starts_on) {
    problems.ends_on = 'Окончание не может быть раньше начала';
  }
  return problems;
};

const longest = (street: StreetMatch) => [...street.lines].sort((a, b) => b.length - a.length)[0];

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
  const [initialPoints] = useState<MapPoint[]>(() => item?.points || []);
  const [formData, setFormData] = useState<FormState>(initial);
  const line = useLineHistory(initialPoints);
  const [street, setStreet] = useState<StreetMatch | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [saving, setSaving] = useState(false);
  const [districtTouched, setDistrictTouched] = useState(Boolean(item));

  const dirty =
    JSON.stringify(formData) !== JSON.stringify(initial) || JSON.stringify(line.points) !== JSON.stringify(initialPoints);

  useEffect(() => {
    setModalDirty(dirty);
  }, [dirty, setModalDirty]);

  useEffect(() => {
    if (districtTouched || line.points.length === 0) return;
    const found = districtAt(line.points[0], districts);
    if (found) setFormData((prev) => (prev.district === found ? prev : { ...prev, district: found }));
  }, [line.points, districts, districtTouched]);

  const setField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const changePoints = (points: MapPoint[]) => {
    line.set(points);
    if (errors.points) setErrors((prev) => ({ ...prev, points: undefined }));
    if (errors.district && !districtTouched) setErrors((prev) => ({ ...prev, district: undefined }));
  };

  const takeChain = (chain: MapPoint[]) => {
    changePoints(chain.map(roundPoint));
    if (street && !formData.name.trim()) {
      setFormData((prev) => ({ ...prev, name: street.name, name_ky: prev.name_ky || street.name_ky }));
      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || readOnly) return;
    const problems = validate(formData, line.points);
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
      schedule: formData.schedule.trim(),
      schedule_ky: formData.schedule_ky.trim(),
      starts_on: formData.starts_on || null,
      ends_on: formData.ends_on || null,
      points: line.points,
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
              placeholder="Например, ремонт дороги, уборка вручную"
            />
          </div>
        </section>

        <section className={styles.formSection}>
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <CalendarClock size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 className={styles.formSectionTitle}>Сроки и график</h4>
              <p className={styles.formSectionHint}>Необязательно: жители увидят их в карточке улицы</p>
            </div>
          </div>
          <div className={styles.formGrid3}>
            <Input
              type="date"
              label="Начало работ"
              value={formData.starts_on}
              onChange={(event) => setField('starts_on', event.target.value)}
              error={errors.starts_on}
            />
            <Input
              type="date"
              label="Окончание работ"
              value={formData.ends_on}
              onChange={(event) => setField('ends_on', event.target.value)}
              error={errors.ends_on}
            />
            <Input
              label="График уборки"
              value={formData.schedule}
              onChange={(event) => setField('schedule', event.target.value)}
              error={errors.schedule}
              maxLength={200}
              placeholder="Например, ежедневно 6:00–9:00"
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
                Цвет линии — статус работ, улица — сплошная линия, маршрут уборки — пунктир
              </p>
            </div>
          </div>
          {!readOnly && (
            <>
              <ol className={styles.steps}>
                {STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <StreetSearch
                selected={street}
                onPick={setStreet}
                onClear={() => setStreet(null)}
                onTakeLongest={() => street && takeChain(longest(street))}
              />
            </>
          )}
          <MapEditor
            districts={districts}
            others={items.filter((other) => other.id !== item?.id)}
            points={line.points}
            kind={formData.kind}
            status={formData.status}
            street={street}
            error={errors.points}
            readOnly={readOnly}
            canUndo={line.canUndo}
            canRedo={line.canRedo}
            onChange={changePoints}
            onUndo={line.undo}
            onRedo={line.redo}
            onTakeChain={takeChain}
          />
        </section>

        <section className={styles.formSection}>
          <div className={styles.formSectionHead}>
            <span className={styles.sectionIcon}>
              <Languages size={16} />
            </span>
            <div className={styles.formSectionText}>
              <h4 className={styles.formSectionTitle}>Кыргызча</h4>
              <p className={styles.formSectionHint}>
                Необязательно: если пусто, на кыргызской версии сайта будет русский текст
              </p>
            </div>
          </div>
          <div className={styles.formGrid3}>
            <Input
              label="Аталышы"
              value={formData.name_ky}
              onChange={(event) => setField('name_ky', event.target.value)}
              error={errors.name_ky}
              maxLength={200}
              placeholder="Мисалы, Чүй проспекти"
            />
            <Input
              label="Тазалоо графиги"
              value={formData.schedule_ky}
              onChange={(event) => setField('schedule_ky', event.target.value)}
              error={errors.schedule_ky}
              maxLength={200}
              placeholder="Мисалы, күн сайын 6:00–9:00"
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
