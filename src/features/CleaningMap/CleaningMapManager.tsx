import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MapPinned, Plus, SearchX } from 'lucide-react';
import styles from './CleaningMap.module.scss';
import { useAuthStore, useCleaningMapStore } from '@/store';
import { useNotificationStore } from '@/store/notification.store';
import { config } from '@/config';
import { DISTRICT_LABELS, DISTRICTS } from '@/config/districts';
import { Button } from '@/components/common/Button';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError } from '@/components/common/LoadError';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBox } from '@/components/common/SearchBox';
import { TableSkeleton } from '@/components/common/Skeleton';
import { CleaningMapForm } from './components/CleaningMapForm';
import { CleaningMapOverview, type CleaningMapOverviewHandle } from './components/CleaningMapOverview';
import { CleaningMapTable } from './components/CleaningMapTable';
import { MAP_KIND_LABELS, MAP_KINDS, MAP_STATUS_COLORS, MAP_STATUS_LABELS, MAP_STATUSES } from './rules';
import type { CleaningMapItem, CleaningMapKind, CleaningMapStatus, DistrictId } from '@/types';

type View = { mode: 'create' } | { mode: 'edit'; item: CleaningMapItem };

const matches = (item: CleaningMapItem, words: string[]) => {
  const text = `${item.name} ${item.name_ky} ${item.note} ${item.note_ky}`.toLowerCase();
  return words.every((word) => text.includes(word));
};

export const CleaningMapManager: React.FC = () => {
  const {
    items,
    districts,
    loading,
    loaded,
    loadError,
    district,
    status,
    kind,
    search,
    load,
    setDistrict,
    setStatus,
    setKind,
    setSearch,
    resetFilters,
    changeStatus,
    deleteItem,
  } = useCleaningMapStore();
  const { canCreate, canEdit, canDelete } = useAuthStore();
  const { showNotification } = useNotificationStore();
  const [view, setView] = useState<View | null>(null);
  const [toDelete, setToDelete] = useState<CleaningMapItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [savingId, setSavingId] = useState<number | null>(null);
  const overviewRef = useRef<CleaningMapOverviewHandle>(null);

  const allowCreate = canCreate('cleaning_map');
  const allowEdit = canEdit('cleaning_map');
  const allowDelete = canDelete('cleaning_map');

  useEffect(() => {
    load();
  }, [load]);

  const visible = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter(
      (item) =>
        (!district || item.district === district) &&
        (!status || item.status === status) &&
        (!kind || item.kind === kind) &&
        matches(item, words),
    );
  }, [items, district, status, kind, search]);

  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(MAP_STATUSES.map((value) => [value, 0])) as Record<CleaningMapStatus, number>;
    items
      .filter((item) => (!district || item.district === district) && (!kind || item.kind === kind))
      .forEach((item) => {
        counts[item.status] += 1;
      });
    return counts;
  }, [items, district, kind]);

  const isFiltered = Boolean(district || status || kind || search);
  const counted = isFiltered ? `найдено: ${visible.length}` : `всего: ${items.length}`;

  const selects = [
    {
      label: 'Фильтр по району',
      all: 'Все районы',
      value: district,
      options: DISTRICTS.map((value) => ({ value, label: DISTRICT_LABELS[value] })),
      onChange: (value: string) => setDistrict(value as DistrictId | ''),
    },
    {
      label: 'Фильтр по статусу работ',
      all: 'Все статусы',
      value: status,
      options: MAP_STATUSES.map((value) => ({ value, label: MAP_STATUS_LABELS[value] })),
      onChange: (value: string) => setStatus(value as CleaningMapStatus | ''),
    },
    {
      label: 'Фильтр по виду',
      all: 'Улицы и маршруты',
      value: kind,
      options: MAP_KINDS.map((value) => ({ value, label: MAP_KIND_LABELS[value] })),
      onChange: (value: string) => setKind(value as CleaningMapKind | ''),
    },
  ];

  const addButton = allowCreate && (
    <Button icon={<Plus />} onClick={() => setView({ mode: 'create' })}>
      Добавить улицу или маршрут
    </Button>
  );

  const handleStatus = async (item: CleaningMapItem, next: CleaningMapStatus) => {
    setSavingId(item.id);
    const result = await changeStatus(item.id, next);
    setSavingId(null);
    if (result.success) showNotification(`${item.name}: ${MAP_STATUS_LABELS[next].toLowerCase()}`, 'success');
    else showNotification(result.message || 'Не удалось изменить статус', 'error');
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    const result = await deleteItem(toDelete.id);
    setDeleting(false);
    if (result.success) {
      showNotification(`${toDelete.name} — убрано с карты`, 'success');
      setToDelete(null);
      setView(null);
    } else {
      showNotification(result.message || 'Не удалось удалить', 'error');
      setToDelete(null);
    }
  };

  const showAll = () => resetFilters();

  const renderContent = () => {
    if (loading && !loaded) return <TableSkeleton />;
    if (loadError) return <LoadError message={loadError} onRetry={load} />;
    if (items.length === 0) {
      return (
        <EmptyState
          icon={MapPinned}
          title="На карте пока нет улиц и маршрутов"
          description="Добавьте улицу или маршрут уборки — линия сразу появится на странице «Карта санитарной очистки»."
          action={addButton}
        />
      );
    }
    if (visible.length === 0) {
      return (
        <EmptyState
          icon={SearchX}
          title="Ничего не найдено"
          description="Измените поиск или фильтры либо посмотрите весь список."
          action={
            <Button variant="outline" onClick={showAll}>
              Показать все
            </Button>
          }
        />
      );
    }
    return (
      <CleaningMapTable
        items={visible}
        allowEdit={allowEdit}
        savingId={savingId}
        onOpen={(item) => setView({ mode: 'edit', item })}
        onShow={(item) => overviewRef.current?.focus(item)}
        onStatus={handleStatus}
      />
    );
  };

  return (
    <div className={styles.manager}>
      <PageHeader
        icon={MapPinned}
        title="Карта очистки"
        description={`Страница «Карта санитарной очистки» на сайте${items.length ? ` · ${counted}` : ''}`}
        actions={
          <div className={styles.headerActions}>
            <a className={styles.siteLink} href={`${config.siteUrl}/services`} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={15} />
              Открыть на сайте
            </a>
            {addButton}
          </div>
        }
      />

      <SearchBox value={search} onChange={setSearch} placeholder="Название или примечание" label="Поиск улицы или маршрута" />

      <div className={styles.filters} role="group" aria-label="Фильтры карты очистки">
        {selects.map((select) => (
          <select
            key={select.label}
            className={`${styles.filterSelect} ${select.value ? styles.filterSelectActive : ''}`}
            value={select.value}
            onChange={(event) => select.onChange(event.target.value)}
            aria-label={select.label}
          >
            <option value="">{select.all}</option>
            {select.options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ))}
      </div>

      {loaded && items.length > 0 && (
        <>
          <div className={styles.statusChips} role="group" aria-label="Статусы работ">
            {MAP_STATUSES.map((value) => {
              const active = status === value;
              return (
                <button
                  key={value}
                  type="button"
                  className={`${styles.statusChip} ${active ? styles.statusChipActive : ''}`}
                  aria-pressed={active}
                  onClick={() => setStatus(active ? '' : value)}
                >
                  <span className={styles.statusDot} style={{ background: MAP_STATUS_COLORS[value] }} aria-hidden />
                  {MAP_STATUS_LABELS[value]}
                  <b>{statusCounts[value]}</b>
                </button>
              );
            })}
          </div>
          <CleaningMapOverview
            ref={overviewRef}
            districts={districts}
            items={visible}
            onOpen={(item) => setView({ mode: 'edit', item })}
          />
        </>
      )}

      {renderContent()}

      <Modal
        key={view ? (view.mode === 'create' ? 'new' : `edit-${view.item.id}`) : 'closed'}
        isOpen={view !== null}
        onClose={() => setView(null)}
        title={view?.mode === 'edit' ? view.item.name : 'Новая улица или маршрут'}
        size="xl"
      >
        {view && (
          <CleaningMapForm
            item={view.mode === 'edit' ? view.item : undefined}
            readOnly={!(view.mode === 'create' ? allowCreate : allowEdit)}
            allowDelete={allowDelete}
            onSaved={(item, created) => {
              setView(null);
              showNotification(`${item.name} — ${created ? 'добавлено на карту' : 'сохранено'}`, 'success');
            }}
            onDelete={() => view.mode === 'edit' && setToDelete(view.item)}
            onCancel={() => setView(null)}
          />
        )}
      </Modal>

      <ConfirmModal
        isOpen={toDelete !== null}
        title="Убрать с карты?"
        message={`«${toDelete?.name ?? ''}» пропадёт с карты санитарной очистки на сайте.`}
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
        isLoading={deleting}
        type="danger"
      />
    </div>
  );
};
