import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authService } from '@/api/services/auth.service';
import { config } from '@/config';
import type { PermissionSection, User } from '@/types';

type Action = 'view' | 'create' | 'edit' | 'delete';

const PERMISSION_SECTION: Partial<Record<PermissionSection, PermissionSection>> = {
  applications: 'vacancies',
};

const NOT_CREATED_IN_ADMIN: PermissionSection[] = ['complaints', 'applications'];

export const isAllowed = (user: User | null, action: Action, section: PermissionSection): boolean => {
  if (!user) return false;
  if (action === 'create' && NOT_CREATED_IN_ADMIN.includes(section)) return false;
  const permissions = user.permissions || [];
  return permissions.includes('*') || permissions.includes(`${action}_${PERMISSION_SECTION[section] ?? section}`);
};

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  serverStatus: 'checking' | 'online' | 'offline';
  isLoading: boolean;
  loginError: string | null;
  clearLoginError: () => void;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  checkServer: () => Promise<void>;
  setServerStatus: (status: 'checking' | 'online' | 'offline') => void;
  refreshPermissions: () => Promise<void>;
  canView: (section: PermissionSection) => boolean;
  canCreate: (section: PermissionSection) => boolean;
  canEdit: (section: PermissionSection) => boolean;
  canDelete: (section: PermissionSection) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      user: null,
      serverStatus: 'checking',
      isLoading: false,
      loginError: null,
      login: async (username: string, password: string) => {
        set({ isLoading: true, loginError: null });
        try {
          const response = await authService.login(username, password);
          if (response.success && response.user) {
            set({ isAuthenticated: true, user: response.user, isLoading: false });
            return true;
          }
          set({ isLoading: false, loginError: response.message || 'Неверный логин или пароль' });
          return false;
        } catch (error) {
          console.error('Login error:', error);
          set({ isLoading: false, loginError: 'Не удалось войти. Проверьте подключение к интернету.' });
          return false;
        }
      },
      logout: () => {
        authService.logout();
        set({ isAuthenticated: false, user: null });
      },
      checkServer: async () => {
        set({ serverStatus: 'checking' });
        try {
          await fetch(`${config.api.baseUrl}/health/`, { signal: AbortSignal.timeout(8000) });
          set({ serverStatus: 'online' });
        } catch {
          set({ serverStatus: 'offline' });
        }
      },
      clearLoginError: () => set({ loginError: null }),
      setServerStatus: (status) => {
        if (get().serverStatus !== status) set({ serverStatus: status });
      },
      refreshPermissions: async () => {
        const result = await authService.refreshCurrentUser();
        if (!result || !get().isAuthenticated) return;
        if (result === 'expired') {
          get().logout();
          set({ loginError: 'Сессия истекла — войдите снова.' });
          return;
        }
        set({ user: result });
      },
      canView: (section) => isAllowed(get().user, 'view', section),
      canCreate: (section) => isAllowed(get().user, 'create', section),
      canEdit: (section) => isAllowed(get().user, 'edit', section),
      canDelete: (section) => isAllowed(get().user, 'delete', section),
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        isAuthenticated: state.isAuthenticated,
        user: state.user,
      }),
    }
  )
);
