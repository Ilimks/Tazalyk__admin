import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockServer, page } from '@/test/server';
import { makeComplaint } from '@/test/fixtures';
import { clearSessionData, useAuthStore } from '@/store';
import { ComplaintsManager } from './ComplaintsManager';

const initialAuth = useAuthStore.getState();

describe('Обращения граждан в админке', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: 'complaints',
        username: 'complaints_manager',
        role: 'complaints_manager',
        permissions: ['view_complaints', 'edit_complaints'],
        createdAt: '2026-12-01T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    clearSessionData();
    useAuthStore.setState(initialAuth, true);
  });

  it('в списке видны номер, тип, тема и район обращения', async () => {
    mockServer().on('GET', '/complaints/', () =>
      json(
        page([
          makeComplaint({
            number: 15,
            appeal_type: 'gratitude',
            appeal_type_label: 'Благодарность',
            complaint_type: 'employee_complaint',
            type_label: 'Работа сотрудника',
            district: 'sverdlovsky',
            district_label: 'Свердловский район',
          }),
        ]),
      ),
    );
    render(<ComplaintsManager />);

    const row = await screen.findByRole('row', { name: /Асанова Айгуль/ });
    expect(row).toHaveTextContent('№ 15');
    expect(row).toHaveTextContent('Благодарность');
    expect(row).toHaveTextContent('Работа сотрудника');
    expect(row).toHaveTextContent('Свердловский район');
    expect(screen.getByRole('heading', { name: 'Обращения граждан' })).toBeInTheDocument();
  });

  it('фильтры по типу обращения и району уходят на сервер', async () => {
    const server = mockServer().on('GET', '/complaints/', () => json(page([makeComplaint()])));
    const user = userEvent.setup();
    render(<ComplaintsManager />);
    await screen.findByRole('row', { name: /Асанова Айгуль/ });

    await user.selectOptions(screen.getByLabelText('Фильтр по типу обращения'), 'question');
    await user.selectOptions(screen.getByLabelText('Фильтр по району'), 'leninsky');

    await waitFor(() => {
      const sent = server.sent('GET', '/complaints/');
      const last = sent[sent.length - 1];
      expect(last?.query.get('appeal_type')).toBe('question');
      expect(last?.query.get('district')).toBe('leninsky');
    });
  });

  it('сотрудник уточняет тип и район в карточке', async () => {
    const complaint = makeComplaint();
    const server = mockServer()
      .on('GET', '/complaints/', () => json(page([complaint])))
      .on('PATCH', `/complaints/${complaint.id}/`, () =>
        json({ ...complaint, appeal_type: 'question', district: 'oktyabrsky', district_label: 'Октябрьский район' }),
      );
    const user = userEvent.setup();
    render(<ComplaintsManager />);

    await user.click(await screen.findByRole('row', { name: /Асанова Айгуль/ }));
    const dialog = await screen.findByRole('dialog', { name: '№ 7 · Не вывезли мусор' });
    expect(within(dialog).getByText(/Обращение № 7/)).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText('Тип обращения'), 'question');
    await user.selectOptions(within(dialog).getByLabelText('Район'), 'oktyabrsky');
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить' }));

    await waitFor(() => expect(server.sent('PATCH', `/complaints/${complaint.id}/`)).toHaveLength(1));
    expect(server.sent('PATCH', `/complaints/${complaint.id}/`)[0].body).toEqual({
      appeal_type: 'question',
      district: 'oktyabrsky',
    });
  });
});
