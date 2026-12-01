import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockServer, page } from '@/test/server';
import { makeComplaint } from '@/test/fixtures';
import { clearSessionData, useAuthStore } from '@/store';
import { ComplaintsManager } from '../ComplaintsManager';
import type { Complaint } from '@/types';

const initialAuth = useAuthStore.getState();

const openComplaint = async (user: ReturnType<typeof userEvent.setup>, complaint: Complaint) => {
  await user.click(await screen.findByRole('row', { name: new RegExp(complaint.full_name) }));
  return screen.findByRole('dialog', { name: `№ ${complaint.number} · ${complaint.subject}` });
};

describe('Ответ заявителю на почту', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: 'complaints',
        username: 'complaints_manager',
        role: 'complaints_manager',
        permissions: ['view_complaints', 'edit_complaints'],
        createdAt: '2026-11-30T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    clearSessionData();
    useAuthStore.setState(initialAuth, true);
  });

  it('ответ уходит после подтверждения, обращение становится решённым, ответ виден в истории', async () => {
    const complaint = makeComplaint();
    const answered = {
      ...complaint,
      status: 'resolved' as const,
      status_label: 'Решено',
      replies: [
        { id: 1, text: 'Мусор вывезли сегодня утром.', email: complaint.email, sent_by_name: 'complaints_manager', sent_at: '2026-12-01T05:00:00Z' },
      ],
    };
    const server = mockServer()
      .on('GET', '/complaints/', () => json(page([complaint])))
      .on('POST', `/complaints/${complaint.id}/reply/`, () => json(answered));
    const user = userEvent.setup();
    render(<ComplaintsManager />);

    const dialog = await openComplaint(user, complaint);
    expect(within(dialog).getByText(`Письмо уйдёт на ${complaint.email} с адреса tazalyk@bishkek.gov.kg`)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Отправить ответ на почту' }));
    expect(within(dialog).getByText('Напишите текст ответа')).toBeInTheDocument();
    expect(server.sent('POST', `/complaints/${complaint.id}/reply/`)).toHaveLength(0);

    await user.type(within(dialog).getByLabelText('Текст ответа'), 'Мусор вывезли сегодня утром.');
    expect(within(dialog).getByRole('checkbox', { name: /Отметить обращение решённым/ })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Отправить ответ на почту' }));

    const confirm = await screen.findByRole('alertdialog', { name: 'Отправить ответ заявителю?' });
    expect(confirm).toHaveTextContent(`Письмо уйдёт на ${complaint.email}`);
    await user.click(within(confirm).getByRole('button', { name: 'Отправить' }));

    expect(await within(dialog).findByText('Мусор вывезли сегодня утром.', { selector: 'span' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Текст ответа')).toHaveValue('');
    expect(within(dialog).getByLabelText(/Статус обращения/)).toHaveValue('resolved');
    expect(server.sent('POST', `/complaints/${complaint.id}/reply/`)[0].body).toEqual({
      text: 'Мусор вывезли сегодня утром.',
      resolve: true,
    });

    await user.click(within(dialog).getAllByRole('button', { name: 'Закрыть' })[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('alertdialog', { name: 'Закрыть без сохранения?' })).not.toBeInTheDocument();
  });

  it('промежуточный ответ отправляется без отметки «решена»', async () => {
    const complaint = makeComplaint();
    const server = mockServer()
      .on('GET', '/complaints/', () => json(page([complaint])))
      .on('POST', `/complaints/${complaint.id}/reply/`, () => json({ ...complaint, status: 'in_progress', status_label: 'В работе' }));
    const user = userEvent.setup();
    render(<ComplaintsManager />);

    const dialog = await openComplaint(user, complaint);
    await user.type(within(dialog).getByLabelText('Текст ответа'), 'Передали бригаде.');
    await user.click(within(dialog).getByRole('checkbox', { name: /Отметить обращение решённым/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Отправить ответ на почту' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Отправить' }));

    expect(await within(dialog).findByDisplayValue('В работе')).toBeInTheDocument();
    expect(server.sent('POST', `/complaints/${complaint.id}/reply/`)[0].body).toEqual({ text: 'Передали бригаде.', resolve: false });
  });

  it('несохранённая заметка не теряется молча после отправки ответа', async () => {
    const complaint = makeComplaint();
    mockServer()
      .on('GET', '/complaints/', () => json(page([complaint])))
      .on('POST', `/complaints/${complaint.id}/reply/`, () => json({ ...complaint, status: 'resolved', status_label: 'Решено' }));
    const user = userEvent.setup();
    render(<ComplaintsManager />);

    const dialog = await openComplaint(user, complaint);
    await user.type(within(dialog).getByLabelText('Заметка сотрудника'), 'Позвонить в пятницу');
    await user.type(within(dialog).getByLabelText('Текст ответа'), 'Вывезли.');
    await user.click(within(dialog).getByRole('button', { name: 'Отправить ответ на почту' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Отправить' }));
    await within(dialog).findByDisplayValue('Решено');

    await user.click(within(dialog).getAllByRole('button', { name: 'Закрыть' })[0]);
    expect(await screen.findByRole('alertdialog', { name: 'Закрыть без сохранения?' })).toBeInTheDocument();
  });

  it('ошибка почты показывается в карточке, текст ответа не теряется', async () => {
    const complaint = makeComplaint();
    mockServer()
      .on('GET', '/complaints/', () => json(page([complaint])))
      .on('POST', `/complaints/${complaint.id}/reply/`, () =>
        json({ detail: 'Почтовый сервер не принял письмо. Ответ не отправлен — попробуйте позже.' }, 502),
      );
    const user = userEvent.setup();
    render(<ComplaintsManager />);

    const dialog = await openComplaint(user, complaint);
    await user.type(within(dialog).getByLabelText('Текст ответа'), 'Ответ');
    await user.click(within(dialog).getByRole('button', { name: 'Отправить ответ на почту' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Отправить' }));

    expect(await within(dialog).findByText(/Почтовый сервер не принял письмо/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Текст ответа')).toHaveValue('Ответ');
  });

  it('пока почта не настроена, вместо формы — понятное объяснение', async () => {
    const complaint = makeComplaint({ replies_enabled: false });
    mockServer().on('GET', '/complaints/', () => json(page([complaint])));
    const user = userEvent.setup();
    render(<ComplaintsManager />);

    const dialog = await openComplaint(user, complaint);
    expect(within(dialog).getByText(/Отправка ответов на почту ещё не настроена/)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Текст ответа')).not.toBeInTheDocument();
  });
});
