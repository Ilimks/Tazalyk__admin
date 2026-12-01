import React, { useEffect, useId, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import styles from '../CleaningMap.module.scss';
import { cleaningMapService } from '@/api/services/cleaningMap.service';
import { useDebounce } from '@/hooks/useDebounce';
import type { StreetMatch } from '@/types';

interface StreetSearchProps {
  selected: StreetMatch | null;
  onPick: (street: StreetMatch) => void;
  onClear: () => void;
  onTakeLongest: () => void;
}

const MIN_QUERY = 2;

export const StreetSearch: React.FC<StreetSearchProps> = ({ selected, onPick, onClear, onTakeLongest }) => {
  const id = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StreetMatch[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'failed'>('idle');
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(query.trim(), 300);
  const requestRef = useRef(0);
  const pickedRef = useRef('');

  useEffect(() => {
    if (debounced.length < MIN_QUERY || debounced === pickedRef.current) {
      requestRef.current += 1;
      if (debounced !== pickedRef.current) setResults([]);
      setState('idle');
      return;
    }
    const request = ++requestRef.current;
    setState('loading');
    cleaningMapService
      .searchStreets(debounced)
      .then(({ results: found }) => {
        if (request !== requestRef.current) return;
        setResults(found);
        setState('done');
        setOpen(true);
      })
      .catch(() => {
        if (request !== requestRef.current) return;
        setResults([]);
        setState('failed');
      });
  }, [debounced]);

  const pick = (street: StreetMatch) => {
    pickedRef.current = street.name;
    onPick(street);
    setOpen(false);
    setQuery(street.name);
  };

  return (
    <div className={styles.streetSearch}>
      <label className={styles.streetLabel} htmlFor={`${id}-street`}>
        Найти улицу
      </label>
      <div className={styles.streetField}>
        <Search size={16} aria-hidden />
        <input
          id={`${id}-street`}
          type="search"
          value={query}
          autoComplete="off"
          placeholder="Например: Чуй, Ахунбаева, Манаса"
          aria-controls={`${id}-results`}
          aria-expanded={open && results.length > 0}
          onChange={(event) => {
            pickedRef.current = '';
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (results[0]) pick(results[0]);
            } else if (event.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        {state === 'loading' && <Loader2 size={16} className={styles.spin} aria-label="Ищу" />}
      </div>

      {open && query.trim().length >= MIN_QUERY && state !== 'loading' && query.trim() !== pickedRef.current && (
        <div id={`${id}-results`} className={styles.streetResults}>
          {state === 'failed' && <p className={styles.streetNote}>Поиск не ответил. Попробуйте ещё раз.</p>}
          {state === 'done' && results.length === 0 && (
            <p className={styles.streetNote}>Такой улицы нет в OpenStreetMap — найдите место на карте вручную.</p>
          )}
          {results.length > 0 && (
            <ul>
              {results.map((street) => (
                <li key={street.name}>
                  <button type="button" onClick={() => pick(street)}>
                    <b>{street.name}</b>
                    {street.name_ky && <span>{street.name_ky}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {selected && (
        <div className={styles.streetFound} role="status">
          <p>
            <b>{selected.name}</b> подсвечена на карте голубым. Нажмите на нужную часть — линия построится по улице.
            Лишние точки потом можно убрать.
          </p>
          <div className={styles.streetFoundActions}>
            <button type="button" className={styles.linkButton} onClick={onTakeLongest}>
              Взять самую длинную часть
            </button>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => {
                onClear();
                pickedRef.current = '';
                setQuery('');
              }}
              aria-label="Убрать подсветку улицы"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
