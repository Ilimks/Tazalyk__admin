import React, { useState } from 'react';
import { Mail, Send, TriangleAlert } from 'lucide-react';
import styles from '@/features/Orders/OrdersManager.module.scss';
import own from '../ComplaintsManager.module.scss';
import { useComplaintsStore } from '@/store';
import { Button } from '@/components/common/Button';
import { Textarea } from '@/components/common/Form';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { FormError } from '@/components/common/FormError';
import { formatters } from '@/utils/formatters';
import { splitSaveErrors } from '@/utils/apiErrors';
import type { Complaint } from '@/types';

export const REPLY_FROM = 'tazalyk@bishkek.gov.kg';

interface ComplaintRepliesProps {
  complaint: Complaint;
  allowEdit: boolean;
  onReplied: (complaint: Complaint) => void;
}

export const ComplaintReplies: React.FC<ComplaintRepliesProps> = ({ complaint, allowEdit, onReplied }) => {
  const { replyComplaint } = useComplaintsStore();
  const [text, setText] = useState('');
  const [resolve, setResolve] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<{ text?: string; form?: string }>({});

  const replies = complaint.replies || [];
  const email = complaint.email.trim();
  const canSend = allowEdit && Boolean(email) && complaint.replies_enabled;

  const askToSend = () => {
    if (!text.trim()) {
      setErrors({ text: 'Напишите текст ответа' });
      return;
    }
    setConfirming(true);
  };

  const send = async () => {
    setSending(true);
    const result = await replyComplaint(complaint.id, { text: text.trim(), resolve });
    setSending(false);
    setConfirming(false);
    if (result.success && result.data) {
      setText('');
      setErrors({});
      onReplied(result.data);
      return;
    }
    const { fieldErrors, message } = splitSaveErrors(result, { text: 'text' });
    setErrors({ ...fieldErrors, form: message });
  };

  return (
    <section className={`${styles.formSection} ${own.wide}`} aria-labelledby="complaint-replies">
      <div className={styles.formSectionHead}>
        <span className={styles.sectionIcon}>
          <Mail size={16} />
        </span>
        <div className={styles.formSectionText}>
          <h4 id="complaint-replies" className={styles.formSectionTitle}>
            Ответ заявителю
          </h4>
          <p className={styles.formSectionHint}>
            {email ? `Письмо уйдёт на ${email} с адреса ${REPLY_FROM}` : 'Заявитель не указал электронную почту'}
          </p>
        </div>
      </div>

      {replies.length > 0 && (
        <ol className={own.replies} aria-label="Отправленные ответы">
          {replies.map((reply) => (
            <li key={reply.id} className={own.reply}>
              <span className={own.replyMeta}>
                {formatters.datetime(reply.sent_at)} · {reply.sent_by_name || 'сотрудник'} → {reply.email}
              </span>
              <span className={own.replyText}>{reply.text}</span>
            </li>
          ))}
        </ol>
      )}

      {allowEdit && email && !complaint.replies_enabled && (
        <div className={styles.alert} role="note">
          <TriangleAlert size={18} />
          <span>
            Отправка ответов на почту ещё не настроена: на сервере нужно вписать пароль почты {REPLY_FROM}.
            Обратитесь к администратору.
          </span>
        </div>
      )}

      {canSend && (
        <div className={own.replyForm}>
          <Textarea
            label="Текст ответа"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setErrors({});
            }}
            error={errors.text}
            rows={5}
            maxLength={5000}
            placeholder="Например: мусор по вашему адресу вывезен сегодня утром. Спасибо, что сообщили."
          />
          <label className={`${styles.checkRow} ${resolve ? styles.checkRowOn : ''}`}>
            <input type="checkbox" checked={resolve} onChange={(event) => setResolve(event.target.checked)} />
            <span className={styles.checkText}>
              <span className={styles.checkTitle}>Отметить обращение решённым</span>
              <span className={styles.checkHint}>Снимите, если ответ промежуточный — обращение останется в работе</span>
            </span>
          </label>
          <FormError message={errors.form} />
          <div>
            <Button type="button" icon={<Send size={16} />} onClick={askToSend} loading={sending}>
              Отправить ответ на почту
            </Button>
          </div>
        </div>
      )}

      {!canSend && replies.length === 0 && !(allowEdit && email && !complaint.replies_enabled) && (
        <p className={styles.muted}>Ответов пока не было</p>
      )}

      <ConfirmModal
        isOpen={confirming}
        type="info"
        title="Отправить ответ заявителю?"
        message={`Письмо уйдёт на ${email}. Отменить отправку будет нельзя.${resolve ? ' Обращение станет «Решено».' : ''}`}
        confirmText="Отправить"
        cancelText="Вернуться"
        onConfirm={send}
        onCancel={() => setConfirming(false)}
        isLoading={sending}
      />
    </section>
  );
};
