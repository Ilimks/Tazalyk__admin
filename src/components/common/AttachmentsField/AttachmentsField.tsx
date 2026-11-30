import React, { useEffect, useRef, useState } from 'react';
import { CloudUpload, X } from 'lucide-react';
import styles from './AttachmentsField.module.scss';
import { FileIcon } from './FileIcon';
import { UploadProgress } from '@/components/common/UploadProgress';
import {
  checkFile,
  formatLimit,
  loadUploadLimits,
  uploadFile,
  type UploadKind,
  type UploadLimits,
  type UploadSection,
} from '@/api/uploads';
import { formatters } from '@/utils/formatters';
import type { Attachment } from '@/types';

export const MAX_ATTACHMENTS = 20;
const ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png';
const TYPES_HINT = 'PDF, Word, Excel или фото скана';

interface AttachmentsFieldProps {
  section: UploadSection;
  value: Attachment[];
  onChange: (files: Attachment[]) => void;
  onBusyChange?: (busy: boolean) => void;
  error?: string;
  emptyTitle?: string;
}

const kindOf = (file: File): UploadKind => (file.type.startsWith('image/') ? 'image' : 'document');

export const AttachmentsField: React.FC<AttachmentsFieldProps> = ({
  section,
  value,
  onChange,
  onBusyChange,
  error,
  emptyTitle = 'Нажмите или перетащите файлы',
}) => {
  const [limits, setLimits] = useState<UploadLimits>();
  const [progress, setProgress] = useState<{ name: string; ratio: number } | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const filesRef = useRef(value);
  filesRef.current = value;

  useEffect(() => {
    loadUploadLimits().then(setLimits).catch(() => undefined);
  }, []);

  const busy = progress !== null;

  const addFiles = async (picked: File[]) => {
    if (busy || picked.length === 0) return;
    const room = MAX_ATTACHMENTS - filesRef.current.length;
    const found: string[] = [];
    if (picked.length > room) found.push(`Можно прикрепить не больше ${MAX_ATTACHMENTS} файлов`);

    const known = await loadUploadLimits().catch(() => undefined);
    onBusyChange?.(true);
    for (const file of picked.slice(0, Math.max(room, 0))) {
      const problem = checkFile(file, known?.[kindOf(file)]);
      if (problem) {
        found.push(problem);
        continue;
      }
      setProgress({ name: file.name, ratio: 0 });
      try {
        const { url, size } = await uploadFile(file, {
          section,
          kind: kindOf(file),
          name: file.name,
          onProgress: (ratio) => setProgress({ name: file.name, ratio }),
        });
        const next = [...filesRef.current, { name: file.name, url, size }];
        filesRef.current = next;
        onChange(next);
      } catch (uploadError) {
        found.push(`«${file.name}»: ${(uploadError as Error).message}`);
      }
    }
    setProgress(null);
    onBusyChange?.(false);
    setProblems(found);
  };

  const remove = (url: string) => {
    setProblems([]);
    onChange(value.filter((item) => item.url !== url));
  };

  const sizeHint = limits ? `, до ${formatLimit(limits.document)}` : '';
  const full = value.length >= MAX_ATTACHMENTS;

  return (
    <div className={styles.field}>
      {value.length > 0 && (
        <ul className={styles.files} aria-label="Прикреплённые файлы">
          {value.map((file) => (
            <li key={file.url} className={`${styles.filePreview} ${styles.fileRow}`}>
              <FileIcon name={file.name} />
              <div className={styles.fileInfo}>
                <a className={`${styles.fileName} ${styles.fileLink}`} href={file.url} target="_blank" rel="noreferrer" title={file.name}>
                  {file.name}
                </a>
                <div className={styles.fileSize}>{formatters.fileSize(file.size)}</div>
              </div>
              <button
                type="button"
                className={styles.removeBtn}
                onClick={() => remove(file.url)}
                aria-label={`Убрать файл «${file.name}»`}
                title="Убрать файл"
                disabled={busy}
              >
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {!full && (
        <div
          className={`${styles.dropzone} ${value.length > 0 ? styles.dropzoneCompact : ''} ${isDragging ? styles.dragging : ''} ${error ? styles.dropzoneError : ''}`}
          role="button"
          tabIndex={0}
          aria-label="Прикрепить файлы"
          aria-disabled={busy}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              if (!busy) inputRef.current?.click();
            }
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            addFiles(Array.from(event.dataTransfer.files));
          }}
          onClick={() => !busy && inputRef.current?.click()}
        >
          <span className={styles.dropzoneIcon}>
            <CloudUpload size={22} />
          </span>
          <span className={styles.dropzoneTitle}>{value.length > 0 ? 'Добавить ещё файлы' : emptyTitle}</span>
          <span className={styles.dropzoneHint}>{`${TYPES_HINT}${sizeHint}`}</span>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className={styles.hiddenFileInput}
        onChange={(event) => {
          addFiles(Array.from(event.target.files || []));
          event.target.value = '';
        }}
      />

      {progress && <UploadProgress ratio={progress.ratio} label={`Загрузка «${progress.name}»`} />}
      {(problems.length > 0 || error) && (
        <ul className={styles.problems}>
          {[...problems, ...(error ? [error] : [])].map((text) => (
            <li key={text} className={styles.fieldError} role="alert">
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
