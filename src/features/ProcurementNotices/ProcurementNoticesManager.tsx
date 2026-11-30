import React, { useEffect, useState } from 'react';
import { Megaphone, Plus, SearchX } from 'lucide-react';
import styles from './ProcurementNoticesManager.module.scss';
import { useAuthStore, useProcurementNoticesStore } from '@/store';
import { useNotificationStore } from '@/store/notification.store';
import { useListSearch } from '@/hooks/useListSearch';
import { Button } from '@/components/common/Button';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError } from '@/components/common/LoadError';
import { Modal } from '@/components/common/Modal';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination/Pagination';
import { SearchBox } from '@/components/common/SearchBox';
import { TableSkeleton } from '@/components/common/Skeleton';
import { CancelForm } from './components/CancelForm';
import { NoticeDetails } from './components/NoticeDetails';
import { NoticeForm } from './components/NoticeForm';
import { NoticeTable } from './components/NoticeTable';
import { StageForm } from './components/StageForm';
import { FILTERS, STAGE_LABELS } from './rules';
import type { NoticeStageKind, ProcurementNotice } from '@/types';

type View =
  | { mode: 'create' }
  | { mode: 'details' | 'edit' | 'republish' | 'cancel'; notice: ProcurementNotice }
  | { mode: 'stage'; notice: ProcurementNotice; kind: NoticeStageKind };

const viewTitle = (view: View): string => {
  if (view.mode === 'create') return 'Новое объявление о закупке';
  const number = `№ ${view.notice.id}`;
  if (view.mode === 'edit') return `Редактировать объявление ${number}`;
  if (view.mode === 'republish') return `Опубликовать повторно ${number}`;
  if (view.mode === 'cancel') return `Отменить закупку ${number}`;
  if (view.mode === 'stage') return `${STAGE_LABELS[view.kind]} · ${number}`;
  return `Объявление ${number}`;
};

const EMPTY_FILTER_TITLES: Record<string, string> = {
  open: 'Сейчас приём заявок не идёт',
  attention: 'Итоги по всем закупкам опубликованы',
  closed: 'Закупок с истёкшим сроком нет',
  draft: 'Черновиков нет',
  cancelled: 'Отменённых закупок нет',
};

export const ProcurementNoticesManager: React.FC = () => {
  const {
    notices,
    loading,
    loadError,
    totalCount,
    currentPage,
    pageSize,
    filter,
    search,
    attentionCount,
    fetchPage,
    setFilter,
    setSearch,
    goToPage,
    fetchAttentionCount,
    deleteStage,
    deleteNotice,
  } = useProcurementNoticesStore();
  const { user, canCreate, canEdit, canDelete } = useAuthStore();
  const { showNotification } = useNotificationStore();
  const searchBox = useListSearch(search, setSearch);
  const [view, setView] = useState<View | null>(null);
  const [stageToRemove, setStageToRemove] = useState<{ notice: ProcurementNotice; kind: NoticeStageKind } | null>(null);
  const [noticeToDelete, setNoticeToDelete] = useState<ProcurementNotice | null>(null);
  const [working, setWorking] = useState(false);

  const allowCreate = canCreate('procurement_notices');
  const allowEdit = canEdit('procurement_notices');
  const allowDelete = canDelete('procurement_notices');
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    fetchPage(1);
    fetchAttentionCount();
  }, [fetchPage, fetchAttentionCount]);

  const totalPages = Math.ceil(totalCount / pageSize);
  const showDetails = (notice: ProcurementNotice) => setView({ mode: 'details', notice });
  const close = () => setView(null);

  const handleRemoveStage = async () => {
    if (!stageToRemove) return;
    setWorking(true);
    const result = await deleteStage(stageToRemove.notice.id, stageToRemove.kind);
    setWorking(false);
    setStageToRemove(null);
    if (result.success && result.data) {
      showDetails(result.data);
      showNotification(`Этап «${STAGE_LABELS[stageToRemove.kind]}» убран с сайта`, 'success');
    } else {
      showNotification(result.message || 'Не удалось убрать этап', 'error');
    }
  };

  const handleDelete = async () => {
    if (!noticeToDelete) return;
    setWorking(true);
    const result = await deleteNotice(noticeToDelete.id);
    setWorking(false);
    setNoticeToDelete(null);
    if (result.success) {
      close();
      showNotification(`Объявление № ${noticeToDelete.id} удалено`, 'success');
    } else {
      showNotification(result.message || 'Не удалось удалить объявление', 'error');
    }
  };

  const addButton = allowCreate && (
    <Button icon={<Plus />} onClick={() => setView({ mode: 'create' })}>
      Новое объявление
    </Button>
  );

  const renderContent = () => {
    if (loading && notices.length === 0) return <TableSkeleton />;
    if (loadError) return <LoadError message={loadError} onRetry={() => fetchPage(currentPage)} />;
    if (notices.length === 0 && search) {
      return (
        <EmptyState
          icon={SearchX}
          title="Ничего не найдено"
          description="Проверьте написание или сократите запрос."
          action={
            <Button variant="outline" onClick={searchBox.reset}>
              Сбросить поиск
            </Button>
          }
        />
      );
    }
    if (notices.length === 0 && filter) {
      return (
        <EmptyState
          icon={SearchX}
          title={EMPTY_FILTER_TITLES[filter]}
          description="Выберите «Все», чтобы увидеть остальные объявления."
          action={
            <Button variant="outline" onClick={() => setFilter('')}>
              Показать все
            </Button>
          }
        />
      );
    }
    if (notices.length === 0) {
      return (
        <EmptyState
          icon={Megaphone}
          title="Объявлений пока нет"
          description="Опубликуйте первое объявление — оно появится на странице «Закупки» сайта."
          action={addButton}
        />
      );
    }
    return <NoticeTable notices={notices} busy={loading} onOpen={showDetails} />;
  };

  const renderView = (current: View) => {
    if (current.mode === 'create' || current.mode === 'edit' || current.mode === 'republish') {
      const notice = current.mode === 'create' ? undefined : current.notice;
      return (
        <NoticeForm
          mode={current.mode}
          notice={notice}
          defaultContacts={notices.find((item) => item.contacts)?.contacts}
          onCancel={() => (notice ? showDetails(notice) : close())}
          onSaved={(saved, published) => {
            showDetails(saved);
            if (current.mode === 'republish') {
              showNotification(`Объявление опубликовано повторно — № ${saved.id}`, 'success');
            } else if (current.mode === 'edit' && current.notice.status === 'published') {
              showNotification('Изменения опубликованы на сайте', 'success');
            } else {
              showNotification(published ? 'Объявление опубликовано на сайте' : 'Черновик сохранён', 'success');
            }
          }}
        />
      );
    }
    if (current.mode === 'stage') {
      return (
        <StageForm
          notice={current.notice}
          kind={current.kind}
          onCancel={() => showDetails(current.notice)}
          onSaved={(saved) => {
            showDetails(saved);
            showNotification(`Этап «${STAGE_LABELS[current.kind]}» опубликован на сайте`, 'success');
          }}
        />
      );
    }
    if (current.mode === 'cancel') {
      return (
        <CancelForm
          notice={current.notice}
          onCancel={() => showDetails(current.notice)}
          onSaved={(saved) => {
            showDetails(saved);
            showNotification(`Закупка № ${saved.id} отменена`, 'success');
          }}
        />
      );
    }
    const { notice } = current;
    return (
      <NoticeDetails
        notice={notice}
        allowEdit={allowEdit}
        allowCreate={allowCreate}
        allowDelete={allowDelete}
        isAdmin={isAdmin}
        onEdit={() => setView({ mode: 'edit', notice })}
        onStage={(kind) => setView({ mode: 'stage', notice, kind })}
        onRemoveStage={(kind) => setStageToRemove({ notice, kind })}
        onCancelNotice={() => setView({ mode: 'cancel', notice })}
        onRepublish={() => setView({ mode: 'republish', notice })}
        onDelete={() => setNoticeToDelete(notice)}
        onClose={close}
      />
    );
  };

  return (
    <div className={styles.manager}>
      <PageHeader
        icon={Megaphone}
        title="Объявления о закупках"
        description={`Страница «Закупки» на сайте${totalCount > 0 ? ` · ${search || filter ? 'найдено' : 'всего'}: ${totalCount}` : ''}`}
        actions={addButton}
      />

      <SearchBox
        value={searchBox.value}
        onChange={searchBox.setValue}
        placeholder="Тема или текст объявления"
        label="Поиск объявления по теме или тексту"
      />

      <div className={styles.pills} role="group" aria-label="Фильтр по статусу">
        {FILTERS.map(({ value, label }) => {
          const isActive = filter === value;
          return (
            <button
              key={value || 'all'}
              type="button"
              className={`${styles.pill} ${isActive ? styles.pillActive : ''}`}
              aria-pressed={isActive}
              onClick={() => !isActive && setFilter(value)}
            >
              {label}
              {value === 'attention' && attentionCount ? <span className={styles.pillCount}>{attentionCount}</span> : null}
            </button>
          );
        })}
      </div>

      {renderContent()}

      {totalPages > 1 && (
        <Pagination currentPage={currentPage} totalPages={totalPages} totalItems={totalCount} onPageChange={goToPage} />
      )}

      <Modal
        key={view ? `${view.mode}-${view.mode === 'create' ? 'new' : view.notice.id}` : 'closed'}
        isOpen={view !== null}
        onClose={close}
        title={view ? viewTitle(view) : ''}
        size="lg"
      >
        {view && renderView(view)}
      </Modal>

      <ConfirmModal
        isOpen={stageToRemove !== null}
        type="warning"
        title="Убрать этап с сайта?"
        message={
          stageToRemove
            ? `Этап «${STAGE_LABELS[stageToRemove.kind]}» и его файлы пропадут со страницы закупки № ${stageToRemove.notice.id}.`
            : ''
        }
        confirmText="Убрать"
        cancelText="Оставить"
        onConfirm={handleRemoveStage}
        onCancel={() => setStageToRemove(null)}
        isLoading={working}
      />

      <ConfirmModal
        isOpen={noticeToDelete !== null}
        title="Удалить объявление?"
        message={
          noticeToDelete?.status === 'draft'
            ? `Черновик № ${noticeToDelete.id} будет удалён вместе с файлами.`
            : `Объявление № ${noticeToDelete?.id ?? ''} исчезнет с сайта вместе с этапами и файлами. Обычно закупку не удаляют, а отменяют.`
        }
        confirmText="Удалить"
        cancelText="Отмена"
        onConfirm={handleDelete}
        onCancel={() => setNoticeToDelete(null)}
        isLoading={working}
        type="danger"
      />
    </div>
  );
};
