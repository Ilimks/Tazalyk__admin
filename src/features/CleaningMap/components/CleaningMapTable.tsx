import React from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import styles from '../CleaningMap.module.scss';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DISTRICT_COLORS, DISTRICT_LABELS } from '@/config/districts';
import { formatters } from '@/utils/formatters';
import {
  MAP_KIND_LABELS,
  MAP_STATUS_BADGES,
  MAP_STATUS_COLORS,
  MAP_STATUS_LABELS,
  MAP_STATUS_OPTIONS,
  formatLength,
  lineLength,
} from '../rules';
import type { CleaningMapItem, CleaningMapStatus } from '@/types';

interface CleaningMapTableProps {
  items: CleaningMapItem[];
  allowEdit: boolean;
  savingId: number | null;
  onOpen: (item: CleaningMapItem) => void;
  onShow: (item: CleaningMapItem) => void;
  onStatus: (item: CleaningMapItem, status: CleaningMapStatus) => void;
}

export const CleaningMapTable: React.FC<CleaningMapTableProps> = ({ items, allowEdit, savingId, onOpen, onShow, onStatus }) => (
  <div className={styles.tableCard}>
    <div className={styles.tableScroll}>
      <table className={`${styles.table} ${styles.mapTable}`}>
        <thead>
          <tr>
            <th className={styles.nameCell}>Название</th>
            <th className={styles.districtCell}>Район</th>
            <th className={styles.statusCell}>Статус работ</th>
            <th className={styles.dateCell}>Изменено</th>
            <th className={styles.showCell}>
              <span className={styles.srOnly}>На карте</span>
            </th>
            <th className={styles.openCell}>
              <span className={styles.srOnly}>Открыть</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr
              key={item.id}
              tabIndex={0}
              onClick={() => onOpen(item)}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onOpen(item);
                }
              }}
            >
              <td className={styles.nameCell}>
                <span className={styles.primary} title={item.name}>
                  <span
                    className={`${styles.rowLine} ${item.kind === 'route' ? styles.legendDashed : ''}`}
                    style={{ color: MAP_STATUS_COLORS[item.status] }}
                    aria-hidden
                  />
                  {item.name}
                </span>
                <span className={styles.secondary}>
                  {item.kind_label || MAP_KIND_LABELS[item.kind]} · {formatLength(lineLength(item.points))}
                </span>
              </td>
              <td className={styles.districtCell}>
                <span className={styles.district}>
                  <span className={styles.swatch} style={{ background: DISTRICT_COLORS[item.district] }} aria-hidden />
                  {DISTRICT_LABELS[item.district] || item.district_label}
                </span>
              </td>
              <td
                className={styles.statusCell}
                onClick={(event) => allowEdit && event.stopPropagation()}
                onKeyDown={(event) => allowEdit && event.stopPropagation()}
              >
                {allowEdit ? (
                  <select
                    className={`${styles.statusSelect} ${styles[`status_${item.status}`] || ''}`}
                    value={item.status}
                    disabled={savingId === item.id}
                    aria-label={`Статус работ: ${item.name}`}
                    onChange={(event) => onStatus(item, event.target.value as CleaningMapStatus)}
                  >
                    {MAP_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <StatusBadge
                    status={MAP_STATUS_BADGES[item.status]}
                    size="sm"
                    label={MAP_STATUS_LABELS[item.status] || item.status_label}
                  />
                )}
              </td>
              <td className={styles.dateCell}>
                <time className={styles.secondary} dateTime={item.updated_at}>
                  {formatters.datetime(item.updated_at)}
                </time>
                {item.updated_by_name && <span className={styles.secondary}>{item.updated_by_name}</span>}
              </td>
              <td className={styles.showCell} onKeyDown={(event) => event.stopPropagation()}>
                <button
                  type="button"
                  className={styles.showButton}
                  onClick={(event) => {
                    event.stopPropagation();
                    onShow(item);
                  }}
                  aria-label={`Показать на карте: ${item.name}`}
                  title="Показать на карте"
                >
                  <MapPin size={16} />
                </button>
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
