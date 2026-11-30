import { FileImage, FileSpreadsheet, FileText } from 'lucide-react';
import styles from './AttachmentsField.module.scss';

const kindOf = (name: string) => {
  const extension = name.split('.').pop()?.toLowerCase() || '';
  if (extension === 'pdf') return { className: styles.filePdf, Icon: FileText };
  if (extension === 'doc' || extension === 'docx') return { className: styles.fileDoc, Icon: FileText };
  if (extension === 'xls' || extension === 'xlsx') return { className: styles.fileXls, Icon: FileSpreadsheet };
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension)) return { className: '', Icon: FileImage };
  return { className: '', Icon: FileText };
};

export const FileIcon: React.FC<{ name: string }> = ({ name }) => {
  const { className, Icon } = kindOf(name);
  return (
    <span className={`${styles.fileIcon} ${className}`} aria-hidden>
      <Icon size={18} />
    </span>
  );
};
