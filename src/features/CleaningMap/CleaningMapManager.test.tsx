import { forwardRef, useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { json, mockServer } from '@/test/server';
import { clearSessionData, useAuthStore } from '@/store';
import { useNotificationStore } from '@/store/notification.store';
import { CleaningMapManager } from './CleaningMapManager';
import type { CleaningMapItem, DistrictShape, MapPoint } from '@/types';

vi.mock('./components/MapEditor', () => ({
  MapEditor: ({
    points,
    readOnly,
    error,
    street,
    canUndo,
    onChange,
    onUndo,
    onTakeChain,
  }: {
    points: MapPoint[];
    readOnly?: boolean;
    error?: string;
    street?: { name: string; lines: MapPoint[][] } | null;
    canUndo?: boolean;
    onChange: (points: MapPoint[]) => void;
    onUndo?: () => void;
    onTakeChain?: (chain: MapPoint[]) => void;
  }) => (
    <div>
      <span>Точек на карте: {points.length}</span>
      {error && <span role="alert">{error}</span>}
      {street && <span>Подсвечена улица: {street.name}</span>}
      {street && (
        <button type="button" onClick={() => onTakeChain?.(street.lines[1])}>
          Нажать на вторую часть улицы
        </button>
      )}
      {!readOnly && (
        <button type="button" onClick={onUndo} disabled={!canUndo}>
          Отменить на тестовой карте
        </button>
      )}
      {!readOnly && (
        <button
          type="button"
          onClick={() =>
            onChange([
              [42.85, 74.55],
              [42.86, 74.56],
            ])
          }
        >
          Нарисовать тестовую линию
        </button>
      )}
    </div>
  ),
}));

const focused = vi.hoisted(() => ({ names: [] as string[] }));

vi.mock('./components/CleaningMapOverview', () => ({
  CleaningMapOverview: forwardRef<{ focus: (item: CleaningMapItem) => void }, { items: CleaningMapItem[] }>(
    ({ items }, ref) => {
      useImperativeHandle(ref, () => ({ focus: (item) => focused.names.push(item.name) }));
      return <div aria-label="Общая карта">{`На общей карте: ${items.length}`}</div>;
    },
  ),
}));

const initialAuth = useAuthStore.getState();

const DISTRICTS: DistrictShape[] = [
  {
    id: 'leninsky',
    name: 'Ленинский',
    name_ky: 'Ленин',
    rings: [
      [
        [42.8, 74.5],
        [42.8, 74.6],
        [42.9, 74.6],
        [42.9, 74.5],
      ],
    ],
  },
];

const makeItem = (overrides: Partial<CleaningMapItem> = {}): CleaningMapItem => ({
  id: 1,
  kind: 'street',
  kind_label: 'Улица',
  name: 'проспект Чуй',
  name_ky: '',
  district: 'pervomaisky',
  district_label: 'Первомайский район',
  status: 'in_progress',
  status_label: 'В работе',
  note: '',
  note_ky: '',
  schedule: '',
  schedule_ky: '',
  starts_on: null,
  ends_on: null,
  points: [
    [42.876, 74.6],
    [42.877, 74.61],
  ],
  updated_by_name: 'content_manager',
  created_at: '2026-12-01T03:00:00Z',
  updated_at: '2026-12-01T03:00:00Z',
  ...overrides,
});

const signIn = (permissions: string[]) =>
  useAuthStore.setState({
    isAuthenticated: true,
    user: {
      id: 'map',
      username: 'map',
      role: permissions.includes('edit_cleaning_map') ? 'content_manager' : 'viewer',
      permissions,
      createdAt: '2026-12-01T00:00:00Z',
    },
  });

const startServer = (items: CleaningMapItem[]) =>
  mockServer()
    .on('GET', '/cleaning-map/items/', () => json(items))
    .on('GET', '/cleaning-map/', () => json({ districts: DISTRICTS, items }));

describe('Карта очистки в админке', () => {
  beforeEach(() => signIn(['view', 'create', 'edit', 'delete'].map((action) => `${action}_cleaning_map`)));

  afterEach(() => {
    clearSessionData();
    useNotificationStore.setState({ notifications: [] });
    useAuthStore.setState(initialAuth, true);
  });

  it('пустая карта предлагает добавить первую улицу', async () => {
    startServer([]);
    render(<CleaningMapManager />);
    expect(await screen.findByText('На карте пока нет улиц и маршрутов')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Добавить улицу или маршрут' }).length).toBeGreaterThan(0);
  });

  it('новая улица: без линии не сохраняется, район подставляется по первой точке', async () => {
    const created = makeItem({ id: 5, name: 'улица Токтогула', district: 'leninsky', district_label: 'Ленинский район' });
    const server = startServer([]).on('POST', '/cleaning-map/items/', () => json(created, 201));
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.click((await screen.findAllByRole('button', { name: 'Добавить улицу или маршрут' }))[0]);
    const form = await screen.findByRole('dialog', { name: 'Новая улица или маршрут' });
    await user.click(within(form).getByRole('button', { name: 'Добавить на карту' }));
    expect(within(form).getByText('Введите название улицы или маршрута')).toBeInTheDocument();
    expect(within(form).getByText('Нарисуйте линию на карте: нужно хотя бы две точки')).toBeInTheDocument();
    expect(server.sent('POST', '/cleaning-map/items/')).toHaveLength(0);

    await user.type(within(form).getByLabelText(/^Название/), '  улица Токтогула ');
    await user.click(within(form).getByRole('button', { name: 'Нарисовать тестовую линию' }));
    expect(within(form).getByLabelText(/Район/)).toHaveValue('leninsky');
    await user.selectOptions(within(form).getByLabelText(/Статус работ/), 'planned');
    fireEvent.change(within(form).getByLabelText('Начало работ'), { target: { value: '2026-12-02' } });
    fireEvent.change(within(form).getByLabelText('Окончание работ'), { target: { value: '2026-12-15' } });
    await user.type(within(form).getByLabelText('График уборки'), 'ежедневно 6:00–9:00');
    await user.click(within(form).getByRole('button', { name: 'Добавить на карту' }));

    await waitFor(() => expect(server.sent('POST', '/cleaning-map/items/')).toHaveLength(1));
    expect(server.sent('POST', '/cleaning-map/items/')[0].body).toEqual({
      kind: 'street',
      name: 'улица Токтогула',
      name_ky: '',
      district: 'leninsky',
      status: 'planned',
      note: '',
      note_ky: '',
      schedule: 'ежедневно 6:00–9:00',
      schedule_ky: '',
      starts_on: '2026-12-02',
      ends_on: '2026-12-15',
      points: [
        [42.85, 74.55],
        [42.86, 74.56],
      ],
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByRole('row', { name: /улица Токтогула/ })).toBeInTheDocument();
  });

  it('статус меняется прямо в таблице, карточка при этом не открывается', async () => {
    const item = makeItem();
    const server = startServer([item]).on('PATCH', '/cleaning-map/items/1/', () =>
      json({ ...item, status: 'done', status_label: 'Завершено' }),
    );
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.selectOptions(await screen.findByLabelText('Статус работ: проспект Чуй'), 'done');

    await waitFor(() => expect(server.sent('PATCH', '/cleaning-map/items/1/')).toHaveLength(1));
    expect(server.sent('PATCH', '/cleaning-map/items/1/')[0].body).toEqual({ status: 'done' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Статус работ: проспект Чуй')).toHaveValue('done'));
  });

  it('фильтры по району и статусу и поиск по названию', async () => {
    startServer([
      makeItem(),
      makeItem({ id: 2, name: 'улица Ахунбаева', district: 'oktyabrsky', status: 'problem' }),
    ]);
    const user = userEvent.setup();
    render(<CleaningMapManager />);
    await screen.findByRole('row', { name: /проспект Чуй/ });

    await user.selectOptions(screen.getByLabelText('Фильтр по району'), 'oktyabrsky');
    expect(screen.queryByRole('row', { name: /проспект Чуй/ })).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /улица Ахунбаева/ })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Фильтр по статусу работ'), 'done');
    expect(screen.getByText('Ничего не найдено')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Показать все' }));

    await user.type(screen.getByRole('searchbox'), 'чуй');
    expect(screen.getByRole('row', { name: /проспект Чуй/ })).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /улица Ахунбаева/ })).not.toBeInTheDocument();
  });

  it('просмотр без права правки: нет кнопок добавления, сохранения и выбора статуса', async () => {
    signIn(['view_cleaning_map']);
    startServer([makeItem()]);
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.click(await screen.findByRole('row', { name: /проспект Чуй/ }));
    const card = await screen.findByRole('dialog', { name: 'проспект Чуй' });
    expect(within(card).queryByRole('button', { name: 'Сохранить' })).not.toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Нарисовать тестовую линию' })).not.toBeInTheDocument();
    expect(within(card).getByLabelText(/^Название/)).toBeDisabled();
    const closeButtons = within(card).getAllByRole('button', { name: 'Закрыть' });
    await user.click(closeButtons[closeButtons.length - 1]);
    expect(screen.queryByRole('button', { name: 'Добавить улицу или маршрут' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Статус работ: проспект Чуй')).not.toBeInTheDocument();
  });

  it('ошибка загрузки показывает кнопку повтора', async () => {
    mockServer()
      .on('GET', '/cleaning-map/items/', () => json({ detail: 'Ошибка' }, 500))
      .on('GET', '/cleaning-map/', () => json({ districts: DISTRICTS, items: [] }));
    render(<CleaningMapManager />);
    expect(await screen.findByRole('button', { name: /Повторить/ })).toBeInTheDocument();
  });

  it('удаление спрашивает подтверждение и убирает строку', async () => {
    const server = startServer([makeItem()]).on('DELETE', '/cleaning-map/items/1/', () => json(null, 204));
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.click(await screen.findByRole('row', { name: /проспект Чуй/ }));
    const card = await screen.findByRole('dialog', { name: 'проспект Чуй' });
    await user.click(within(card).getByRole('button', { name: 'Удалить' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Удалить' }));

    await waitFor(() => expect(server.sent('DELETE', '/cleaning-map/items/1/')).toHaveLength(1));
    await waitFor(() => expect(screen.queryByRole('row', { name: /проспект Чуй/ })).not.toBeInTheDocument());
  });
});

describe('Удобство рисования и поиск улицы', () => {
  beforeEach(() => signIn(['view', 'create', 'edit', 'delete'].map((action) => `${action}_cleaning_map`)));

  afterEach(() => {
    clearSessionData();
    useNotificationStore.setState({ notifications: [] });
    useAuthStore.setState(initialAuth, true);
    focused.names = [];
  });

  it('найденная улица подсвечивается, её часть берётся линией, название подставляется, действие отменяется', async () => {
    const server = startServer([]).on('GET', '/cleaning-map/streets/', () =>
      json({
        results: [
          {
            name: 'проспект Чуй',
            name_ky: 'Чүй проспекти',
            lines: [
              [
                [42.876, 74.58],
                [42.876, 74.59],
              ],
              [
                [42.85, 74.55],
                [42.851, 74.552],
                [42.852, 74.554],
              ],
            ],
          },
        ],
      }),
    );
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.click((await screen.findAllByRole('button', { name: 'Добавить улицу или маршрут' }))[0]);
    const form = await screen.findByRole('dialog', { name: 'Новая улица или маршрут' });
    await user.type(within(form).getByLabelText('Найти улицу'), 'чуй');
    await user.click(await within(form).findByRole('button', { name: /проспект Чуй/ }));

    expect(server.sent('GET', '/cleaning-map/streets/').at(-1)?.query.get('q')).toBe('чуй');
    expect(within(form).getByText('Подсвечена улица: проспект Чуй')).toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: 'Нажать на вторую часть улицы' }));
    expect(within(form).getByText('Точек на карте: 3')).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Название/)).toHaveValue('проспект Чуй');
    expect(within(form).getByLabelText('Аталышы')).toHaveValue('Чүй проспекти');
    expect(within(form).getByLabelText(/Район/)).toHaveValue('leninsky');

    await user.click(within(form).getByRole('button', { name: 'Отменить на тестовой карте' }));
    expect(within(form).getByText('Точек на карте: 0')).toBeInTheDocument();
  });

  it('пустой поиск и улица, которой нет, объясняются', async () => {
    startServer([]).on('GET', '/cleaning-map/streets/', () => json({ results: [] }));
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.click((await screen.findAllByRole('button', { name: 'Добавить улицу или маршрут' }))[0]);
    const form = await screen.findByRole('dialog', { name: 'Новая улица или маршрут' });
    await user.type(within(form).getByLabelText('Найти улицу'), 'нетакой');
    expect(await within(form).findByText(/Такой улицы нет в OpenStreetMap/)).toBeInTheDocument();
  });

  it('окончание работ раньше начала не сохраняется', async () => {
    const server = startServer([makeItem()]);
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    await user.click(await screen.findByRole('row', { name: /проспект Чуй/ }));
    const card = await screen.findByRole('dialog', { name: 'проспект Чуй' });
    fireEvent.change(within(card).getByLabelText('Начало работ'), { target: { value: '2026-12-15' } });
    fireEvent.change(within(card).getByLabelText('Окончание работ'), { target: { value: '2026-12-02' } });
    await user.click(within(card).getByRole('button', { name: 'Сохранить' }));

    expect(within(card).getByText('Окончание не может быть раньше начала')).toBeInTheDocument();
    expect(server.sent('PUT', '/cleaning-map/items/1/')).toHaveLength(0);
  });

  it('статусы с количеством фильтруют список и общую карту, кнопка показывает улицу на карте', async () => {
    startServer([
      makeItem(),
      makeItem({ id: 2, name: 'улица Ахунбаева', status: 'done' }),
      makeItem({ id: 3, name: 'улица Токтогула', status: 'done' }),
    ]);
    const user = userEvent.setup();
    render(<CleaningMapManager />);

    const chip = await screen.findByRole('button', { name: /Завершено\s*2/ });
    expect(screen.getByText('На общей карте: 3')).toBeInTheDocument();
    await user.click(chip);
    expect(screen.getByText('На общей карте: 2')).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /проспект Чуй/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Показать на карте: улица Ахунбаева' }));
    expect(focused.names).toEqual(['улица Ахунбаева']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
