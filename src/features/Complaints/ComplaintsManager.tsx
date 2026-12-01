import React, { useEffect, useState } from 'react';
import { MessageSquareWarning, SearchX } from 'lucide-react';
import styles from '@/features/Orders/OrdersManager.module.scss';
import own from './ComplaintsManager.module.scss';
import { useAuthStore, useComplaintsStore } from '@/store';
import { useNotificationStore } from '@/store/notification.store';
import { useOpenRecordStore } from '@/store/openRecord.store';
import { useListSearch } from '@/hooks/useListSearch';
import { Button } from '@/components/common/Button';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError } from '@/components/common/LoadError';
import { TableSkeleton } from '@/components/common/Skeleton';
import { SearchBox } from '@/components/common/SearchBox';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination/Pagination';
import { ComplaintDetails } from './components/ComplaintDetails';
import { ComplaintTable } from './components/ComplaintTable';
import { DISTRICT_LABELS, DISTRICTS } from '@/config/districts';
import {
  APPEAL_TYPE_LABELS,
  APPEAL_TYPES,
  COMPLAINT_FILTER_LABELS,
  COMPLAINT_STATUSES,
  COMPLAINT_TYPE_LABELS,
  COMPLAINT_TYPES,
  appealTitle,
} from './statuses';
import type { AppealType, Complaint, ComplaintStatus, ComplaintType, DistrictId } from '@/types';

const PAGE_SIZE = 10;

const statusFilters: { value: ComplaintStatus | ''; label: string }[] = [
  { value: '', label: 'Все' },
  ...COMPLAINT_STATUSES.map((value) => ({ value, label: COMPLAINT_FILTER_LABELS[value] })),
];

export const ComplaintsManager: React.FC = () => {
  const {
    complaints,
    loading,
    totalCount,
    currentPage,
    pageSize,
    status,
    appealType,
    complaintType,
    district,
    newCount,
    fetchPage,
    search,
    setSearch,
    fetchNewCount,
    setStatus,
    setAppealType,
    setComplaintType,
    setDistrict,
    resetFilters,
    deleteComplaint,
    goToPage,
  } = useComplaintsStore();
  const loadError = useComplaintsStore((state) => state.loadError);
  const retryLoad = () => {
    const { currentPage, pageSize, fetchPage } = useComplaintsStore.getState();
    fetchPage(currentPage, pageSize);
  };
  const { canEdit, canDelete } = useAuthStore();
  const searchBox = useListSearch(search, setSearch);
  const { showNotification } = useNotificationStore();

  const [selected, setSelected] = useState<Complaint | null>(null);
  const [toDelete, setToDelete] = useState<Complaint | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    fetchPage(1, PAGE_SIZE);
    fetchNewCount();
  }, [fetchPage, fetchNewCount]);

  useEffect(() => {
    const record = useOpenRecordStore.getState().take('complaints');
    if (record) setSelected(record);
  }, []);

  const totalPages = Math.ceil(totalCount / pageSize);

  const showAll = () => {
    searchBox.setValue('');
    resetFilters();
  };
  const isFiltered = Boolean(status || appealType || complaintType || district);
  const countLabel =
    appealType || complaintType || district || search
      ? 'найдено'
      : status
        ? COMPLAINT_FILTER_LABELS[status].toLowerCase()
        : 'всего';

  const selects = [
    {
      label: 'Фильтр по типу обращения',
      all: 'Все типы',
      value: appealType,
      options: APPEAL_TYPES.map((value) => ({ value, label: APPEAL_TYPE_LABELS[value] })),
      onChange: (value: string) => setAppealType(value as AppealType | ''),
    },
    {
      label: 'Фильтр по теме обращения',
      all: 'Все темы',
      value: complaintType,
      options: COMPLAINT_TYPES.map((value) => ({ value, label: COMPLAINT_TYPE_LABELS[value] })),
      onChange: (value: string) => setComplaintType(value as ComplaintType | ''),
    },
    {
      label: 'Фильтр по району',
      all: 'Все районы',
      value: district,
      options: DISTRICTS.map((value) => ({ value, label: DISTRICT_LABELS[value] })),
      onChange: (value: string) => setDistrict(value as DistrictId | ''),
    },
  ];

  const handleSaved = (complaint: Complaint) => {
    setSelected(null);
    showNotification(`Обращение № ${complaint.number}: ${complaint.full_name} — сохранено`, 'success');
  };

  const handleReplied = (complaint: Complaint) => {
    setSelected(complaint);
    showNotification(`Ответ отправлен на ${complaint.email}`, 'success');
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    const success = await deleteComplaint(toDelete.id);
    setIsDeleting(false);
    setToDelete(null);
    if (success) {
      setSelected(null);
      showNotification('Обращение и его фото удалены', 'success');
    } else {
      showNotification('Не удалось удалить обращение', 'error');
    }
  };

  const renderContent = () => {
    if (loading && complaints.length === 0) {
      return (
        <TableSkeleton />
      );
    }

    if (loadError) {
      return <LoadError message={loadError} onRetry={retryLoad} />;
    }

    if (complaints.length === 0 && search) {
      return (
        <EmptyState
          icon={SearchX}
          title="Ничего не найдено"
          description="Проверьте написание или номер либо посмотрите все обращения."
          action={
            <Button variant="outline" onClick={showAll}>
              Показать все
            </Button>
          }
        />
      );
    }

    if (complaints.length === 0 && isFiltered) {
      return (
        <EmptyState
          icon={MessageSquareWarning}
          title="Нет обращений по выбранному фильтру"
          description="Выберите другой статус, тип, тему или район либо посмотрите все обращения."
          action={
            <Button variant="outline" onClick={showAll}>
              Показать все
            </Button>
          }
        />
      );
    }

    if (complaints.length === 0) {
      return (
        <EmptyState
          icon={MessageSquareWarning}
          title="Обращений пока нет"
          description="Жалобы, предложения и вопросы, отправленные с сайта, появятся здесь."
        />
      );
    }

    return <ComplaintTable complaints={complaints} busy={loading} onOpen={setSelected} />;
  };

  return (
    <div className={styles.manager}>
      <PageHeader
        icon={MessageSquareWarning}
        title="Обращения граждан"
        description={`Жалобы, предложения и вопросы с сайта${totalCount > 0 ? ` · ${countLabel}: ${totalCount}` : ''}`}
      />

      <SearchBox
        value={searchBox.value}
        onChange={searchBox.setValue}
        placeholder="Номер, ФИО, телефон, заголовок, текст или адрес"
        label="Поиск обращения по номеру, ФИО, телефону, заголовку, тексту или адресу"
      />

      <div className={own.filters}>
        <div className={styles.pills} role="group" aria-label="Фильтр по статусу">
          {statusFilters.map(({ value, label }) => {
            const isActive = status === value;
            return (
              <button
                key={value || 'all'}
                type="button"
                className={`${styles.pill} ${isActive ? styles.pillActive : ''}`}
                aria-pressed={isActive}
                onClick={() => !isActive && setStatus(value)}
              >
                {label}
                {value === 'new' && newCount ? <span className={styles.pillCount}>{newCount}</span> : null}
              </button>
            );
          })}
        </div>

        <div className={own.selects}>
          {selects.map((select) => (
            <select
              key={select.label}
              className={`${own.typeSelect} ${select.value ? own.typeSelectActive : ''}`}
              value={select.value}
              onChange={(e) => select.onChange(e.target.value)}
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
      </div>

      {renderContent()}

      {totalPages > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalCount}
          onPageChange={goToPage}
        />
      )}

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? appealTitle(selected) || selected.type_label : ''}
        size="lg"
      >
        {selected && (
          <ComplaintDetails
            key={selected.id}
            complaint={selected}
            allowEdit={canEdit('complaints')}
            allowDelete={canDelete('complaints')}
            onSaved={handleSaved}
            onReplied={handleReplied}
            onDelete={() => setToDelete(selected)}
            onClose={() => setSelected(null)}
          />
        )}
      </Modal>

      <ConfirmModal
        isOpen={Boolean(toDelete)}
        title="Удалить обращение?"
        message={`Обращение № ${toDelete?.number ?? ''} «${toDelete?.subject ?? ''}» (${toDelete?.full_name ?? ''}) и его фото будут удалены без возможности восстановления.`}
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleConfirmDelete}
        onCancel={() => setToDelete(null)}
        isLoading={isDeleting}
        type="danger"
      />
    </div>
  );
};
