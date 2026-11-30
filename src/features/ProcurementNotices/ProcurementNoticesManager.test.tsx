import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockServer, page } from '@/test/server';
import { UPLOAD_LIMITS, makeNotice } from '@/test/fixtures';
import { clearSessionData, useAuthStore } from '@/store';
import { useNotificationStore } from '@/store/notification.store';
import { ProcurementNoticesManager } from './ProcurementNoticesManager';
import type { ProcurementNotice } from '@/types';

const initialAuth = useAuthStore.getState();
const PAST = '2026-01-10T04:00:00Z';
const FUTURE = '2031-03-01T04:00:00Z';

const startServer = (notices: ProcurementNotice[]) =>
  mockServer()
    .on('GET', '/procurement-notices/', () => json(page(notices)))
    .on('GET', '/uploads/', () => json(UPLOAD_LIMITS));

const openNotice = async (user: ReturnType<typeof userEvent.setup>, notice: ProcurementNotice) => {
  await user.click(await screen.findByRole('row', { name: `№ ${notice.id} — ${notice.title}` }));
  return screen.findByRole('dialog', { name: `Объявление № ${notice.id}` });
};

const stageRow = (dialog: HTMLElement, title: string) => {
  const list = within(dialog).getByRole('list', { name: '' }) as HTMLElement;
  const item = within(list)
    .getAllByRole('listitem')
    .find((row) => within(row).queryByText(title, { selector: 'span' }));
  if (!item) throw new Error(`Нет этапа «${title}»`);
  return item;
};

describe('Объявления о закупках в админке', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: true,
      user: {
        id: 'zakupki',
        username: 'zakupki',
        role: 'procurement_manager',
        permissions: ['view', 'create', 'edit', 'delete'].map((action) => `${action}_procurement_notices`),
        createdAt: '2026-11-30T00:00:00Z',
      },
    });
  });

  afterEach(() => {
    clearSessionData();
    useAuthStore.setState(initialAuth, true);
  });

  it('новое объявление: пустую форму не отправляет, заполненную публикует со временем по Бишкеку', async () => {
    const created = makeNotice({ id: 7, deadline: FUTURE, state: 'accepting' });
    const server = startServer([]).on('POST', '/procurement-notices/', () => json(created, 201));
    const user = userEvent.setup();
    render(<ProcurementNoticesManager />);

    await user.click((await screen.findAllByRole('button', { name: 'Новое объявление' }))[0]);
    const form = await screen.findByRole('dialog', { name: 'Новое объявление о закупке' });
    await user.click(within(form).getByRole('button', { name: 'Опубликовать' }));

    expect(within(form).getByText('Введите тему объявления')).toBeInTheDocument();
    expect(within(form).getByText('Укажите крайний срок')).toBeInTheDocument();
    expect(server.sent('POST', '/procurement-notices/')).toHaveLength(0);

    await user.type(within(form).getByLabelText(/Тема/), 'Закупка системного блока');
    await user.selectOptions(within(form).getByLabelText(/Тип объявления/), 'quotation');
    await user.selectOptions(within(form).getByLabelText(/Категория/), 'goods');
    fireEvent.change(within(form).getByLabelText(/Крайний срок/), { target: { value: '2031-03-01T10:00' } });
    await user.selectOptions(within(form).getByLabelText(/Способ подачи/), 'email');
    await user.type(within(form).getByLabelText(/Описание объявления/), 'Системный блок и роутер');
    await user.type(within(form).getByLabelText(/Куда подавать/), 'zakupki@example.kg');
    await user.click(within(form).getByRole('button', { name: 'Опубликовать' }));

    expect(await screen.findByRole('dialog', { name: 'Объявление № 7' })).toBeInTheDocument();
    expect(server.sent('POST', '/procurement-notices/')[0].body).toEqual({
      title: 'Закупка системного блока',
      kind: 'quotation',
      category: 'goods',
      deadline: '2031-03-01T10:00:00+06:00',
      description: 'Системный блок и роутер',
      submission: 'email',
      contacts: 'zakupki@example.kg',
      attachments: [],
      status: 'published',
      previous: null,
    });
  });

  it('до крайнего срока этапы закрыты, после — итоги публикуются и видны в карточке', async () => {
    const open = makeNotice({ id: 3, title: 'Маячки', deadline: FUTURE, state: 'accepting' });
    const closed = makeNotice({ id: 5, deadline: PAST, state: 'review' });
    const withResults = {
      ...closed,
      state: 'results' as const,
      stages: [{ kind: 'results' as const, note: 'Победитель — ОсОО «Свет»', attachments: [], published_at: PAST, updated_at: PAST }],
    };
    const server = startServer([open, closed]).on('POST', '/procurement-notices/5/stages/', () => json(withResults, 201));
    const user = userEvent.setup();
    render(<ProcurementNoticesManager />);

    const openDialog = await openNotice(user, open);
    expect(within(openDialog).queryByRole('button', { name: 'Опубликовать' })).not.toBeInTheDocument();
    expect(within(openDialog).getAllByText('Доступно после крайнего срока')).toHaveLength(4);
    await user.click(within(openDialog).getAllByRole('button', { name: 'Закрыть' })[0]);

    const dialog = await openNotice(user, closed);
    expect(within(stageRow(dialog, 'Договор')).getByText('Сначала опубликуйте итоги')).toBeInTheDocument();
    await user.click(within(stageRow(dialog, 'Итоги')).getByRole('button', { name: 'Опубликовать' }));

    const stageForm = await screen.findByRole('dialog', { name: 'Итоги · № 5' });
    await user.click(within(stageForm).getByRole('button', { name: 'Опубликовать' }));
    expect(within(stageForm).getByText('Прикрепите файл или напишите пояснение')).toBeInTheDocument();
    await user.type(within(stageForm).getByLabelText('Пояснение'), 'Победитель — ОсОО «Свет»');
    await user.click(within(stageForm).getByRole('button', { name: 'Опубликовать' }));

    const updated = await screen.findByRole('dialog', { name: 'Объявление № 5' });
    expect(within(updated).getByText('Победитель — ОсОО «Свет»')).toBeInTheDocument();
    expect(within(stageRow(updated, 'Итоги')).getByRole('button', { name: 'Убрать' })).toBeInTheDocument();
    expect(server.sent('POST', '/procurement-notices/5/stages/')[0].body).toEqual({
      kind: 'results',
      note: 'Победитель — ОсОО «Свет»',
      attachments: [],
    });
  });

  it('отмена требует причину и отправляет её на сервер', async () => {
    const notice = makeNotice({ id: 4, deadline: FUTURE, state: 'accepting' });
    const cancelled = { ...notice, status: 'cancelled' as const, state: 'cancelled' as const, cancel_reason: 'Изменилась потребность', cancelled_at: PAST };
    const server = startServer([notice]).on('POST', '/procurement-notices/4/cancel/', () => json(cancelled));
    const user = userEvent.setup();
    render(<ProcurementNoticesManager />);

    const dialog = await openNotice(user, notice);
    await user.click(within(dialog).getByRole('button', { name: 'Отменить закупку' }));
    const form = await screen.findByRole('dialog', { name: 'Отменить закупку № 4' });
    await user.click(within(form).getByRole('button', { name: 'Отменить закупку' }));
    expect(within(form).getByText('Укажите причину отмены')).toBeInTheDocument();
    expect(server.sent('POST', '/procurement-notices/4/cancel/')).toHaveLength(0);

    await user.type(within(form).getByLabelText(/Причина отмены/), 'Изменилась потребность');
    await user.click(within(form).getByRole('button', { name: 'Отменить закупку' }));

    const updated = await screen.findByRole('dialog', { name: 'Объявление № 4' });
    expect(within(updated).getByText('Изменилась потребность')).toBeInTheDocument();
    expect(within(updated).queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument();
    expect(server.sent('POST', '/procurement-notices/4/cancel/')[0].body).toEqual({ reason: 'Изменилась потребность' });
  });

  it('повторная публикация берёт текст и файлы, но просит новый срок', async () => {
    const file = { name: 'ТЗ.pdf', url: 'https://api.mptazalyk.kg/media/procurement/tz.pdf', size: 2048 };
    const notice = makeNotice({ id: 5, deadline: PAST, state: 'review', attachments: [file] });
    const repeat = makeNotice({ id: 8, deadline: FUTURE, previous: 5 });
    const server = startServer([notice]).on('POST', '/procurement-notices/', () => json(repeat, 201));
    const user = userEvent.setup();
    render(<ProcurementNoticesManager />);

    const dialog = await openNotice(user, notice);
    expect(within(dialog).queryByRole('button', { name: 'Редактировать' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Опубликовать повторно' }));

    const form = await screen.findByRole('dialog', { name: 'Опубликовать повторно № 5' });
    expect(within(form).getByLabelText(/Тема/)).toHaveValue(notice.title);
    expect(within(form).getByRole('link', { name: 'ТЗ.pdf' })).toBeInTheDocument();
    expect(within(form).getByLabelText(/Крайний срок/)).toHaveValue('');

    fireEvent.change(within(form).getByLabelText(/Крайний срок/), { target: { value: '2031-03-01T10:00' } });
    await user.click(within(form).getByRole('button', { name: 'Опубликовать повторно' }));

    expect(await screen.findByRole('dialog', { name: 'Объявление № 8' })).toBeInTheDocument();
    const body = server.sent('POST', '/procurement-notices/')[0].body as Record<string, unknown>;
    expect(body.previous).toBe(5);
    expect(body.attachments).toEqual([file]);
    expect(body.deadline).toBe('2031-03-01T10:00:00+06:00');
  });

  it('опубликованное объявление менеджер не удаляет, черновик — удаляет', async () => {
    const published = makeNotice({ id: 5, deadline: FUTURE });
    const draft = makeNotice({ id: 6, title: 'Черновик', status: 'draft', state: 'draft', published_at: null });
    const server = startServer([published, draft]).on('DELETE', '/procurement-notices/6/', () => json({}, 204));
    const user = userEvent.setup();
    render(<ProcurementNoticesManager />);

    const publishedDialog = await openNotice(user, published);
    expect(within(publishedDialog).queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument();
    await user.click(within(publishedDialog).getAllByRole('button', { name: 'Закрыть' })[0]);

    const draftDialog = await openNotice(user, draft);
    expect(within(draftDialog).getByText('Черновик — на сайте не виден')).toBeInTheDocument();
    await user.click(within(draftDialog).getByRole('button', { name: 'Удалить' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Удалить объявление?' });
    expect(confirm).toHaveTextContent('Черновик № 6 будет удалён вместе с файлами.');
    await user.click(within(confirm).getByRole('button', { name: 'Удалить' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Объявление № 6' })).not.toBeInTheDocument());
    expect(server.sent('DELETE', '/procurement-notices/6/')).toHaveLength(1);
    expect(useNotificationStore.getState().notifications.map((item) => item.message)).toContain('Объявление № 6 удалено');
  });
});
