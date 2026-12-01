import { describe, expect, it } from 'vitest';
import { isAllowed } from './auth.slice';
import type { User } from '@/types';

const userWith = (permissions: string[], role: User['role'] = 'viewer'): User => ({
  id: role,
  username: role,
  role,
  permissions,
  createdAt: '2026-11-30T00:00:00Z',
});

describe('Права учётной записи', () => {
  it('менеджер по закупкам ведёт и объявления, и реестр, но не новости', () => {
    const manager = userWith(
      ['view', 'create', 'edit', 'delete'].flatMap((action) => [`${action}_procurements`, `${action}_procurement_notices`]),
      'procurement_manager',
    );
    for (const action of ['view', 'create', 'edit', 'delete'] as const) {
      expect(isAllowed(manager, action, 'procurement_notices')).toBe(true);
      expect(isAllowed(manager, action, 'procurements')).toBe(true);
    }
    expect(isAllowed(manager, 'view', 'news')).toBe(false);
  });

  it('«только просмотр» видит объявления, но ничего не меняет', () => {
    const viewer = userWith(['view_procurement_notices']);
    expect(isAllowed(viewer, 'view', 'procurement_notices')).toBe(true);
    expect(isAllowed(viewer, 'create', 'procurement_notices')).toBe(false);
    expect(isAllowed(viewer, 'edit', 'procurement_notices')).toBe(false);
  });

  it('администратору можно всё, кроме создания обращений и откликов вручную', () => {
    const admin = userWith(['*'], 'admin');
    expect(isAllowed(admin, 'delete', 'procurement_notices')).toBe(true);
    expect(isAllowed(admin, 'create', 'orders')).toBe(true);
    expect(isAllowed(admin, 'create', 'complaints')).toBe(false);
    expect(isAllowed(admin, 'create', 'applications')).toBe(false);
  });

  it('отклики открываются по правам на вакансии', () => {
    const hr = userWith(['view_vacancies', 'edit_vacancies'], 'hr_manager');
    expect(isAllowed(hr, 'view', 'applications')).toBe(true);
    expect(isAllowed(hr, 'edit', 'applications')).toBe(true);
    expect(isAllowed(hr, 'delete', 'applications')).toBe(false);
  });

  it('без входа прав нет', () => {
    expect(isAllowed(null, 'view', 'procurement_notices')).toBe(false);
  });
});
