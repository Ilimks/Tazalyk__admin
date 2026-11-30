import { ChevronRight } from 'lucide-react';
import styles from '../ProcurementNoticesManager.module.scss';
import { StatusBadge } from '@/components/common/StatusBadge';
import { formatBusinessDate, formatBusinessDateTime } from '@/utils/date';
import { CATEGORY_LABELS, KIND_LABELS, STATE_BADGES, STATE_LABELS } from '../rules';
import type { ProcurementNotice } from '@/types';

interface NoticeTableProps {
  notices: ProcurementNotice[];
  busy?: boolean;
  onOpen: (notice: ProcurementNotice) => void;
}

const AWAITING = new Set(['review', 'protocol']);

export const NoticeTable: React.FC<NoticeTableProps> = ({ notices, busy = false, onOpen }) => (
  <div className={`${styles.tableCard} ${busy ? styles.busy : ''}`} aria-busy={busy}>
    <div className={styles.tableScroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th className={styles.numberCell}>№</th>
            <th className={styles.titleCell}>Тема объявления</th>
            <th className={styles.deadlineCell}>Крайний срок</th>
            <th className={styles.publishedCell}>Опубликовано</th>
            <th className={styles.statusCell}>Статус</th>
            <th className={styles.openCell}>
              <span className={styles.srOnly}>Открыть</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {notices.map((notice) => (
            <tr
              key={notice.id}
              tabIndex={0}
              aria-label={`№ ${notice.id} — ${notice.title}`}
              onClick={() => onOpen(notice)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onOpen(notice);
                }
              }}
            >
              <td className={styles.numberCell}>
                <span className={styles.number}>№ {notice.id}</span>
              </td>
              <td className={styles.titleCell}>
                <span className={styles.title} title={notice.title}>
                  {notice.title}
                </span>
                <span className={styles.secondary}>
                  {KIND_LABELS[notice.kind]} · {CATEGORY_LABELS[notice.category]}
                </span>
              </td>
              <td className={styles.deadlineCell}>
                <time
                  dateTime={notice.deadline}
                  className={AWAITING.has(notice.state) ? styles.overdue : styles.secondary}
                >
                  {formatBusinessDateTime(notice.deadline)}
                </time>
              </td>
              <td className={styles.publishedCell}>
                {notice.published_at ? (
                  <time className={styles.secondary} dateTime={notice.published_at}>
                    {formatBusinessDate(notice.published_at)}
                  </time>
                ) : (
                  <span className={styles.muted}>—</span>
                )}
              </td>
              <td className={styles.statusCell}>
                <StatusBadge status={STATE_BADGES[notice.state]} size="sm" label={STATE_LABELS[notice.state]} />
              </td>
              <td className={styles.openCell}>
                <ChevronRight size={18} className={styles.openIcon} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);
