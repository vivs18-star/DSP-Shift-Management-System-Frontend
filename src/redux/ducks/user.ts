import { tokenStorage } from '@api/tokenStorage';
import { type PayloadAction, createSlice } from '@reduxjs/toolkit';
import * as Sentry from '@sentry/react';

import type { PreferredLanguage } from '@/constants/preferredLanguage';

export type ModulePermissions = {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

export type PermissionsMap = Record<string, ModulePermissions>;

export type UserState = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: {
    id: string;
    name: string;
    slug: string;
  } | null;
  authProvider: string;
  token?: string | null;
  refreshToken?: string | null;
  isSeededSuperAdmin?: boolean;
  mustChangePassword?: boolean;
  allowOneToTwoCare?: boolean;
  preferredLanguage?: PreferredLanguage;
  permissions?: PermissionsMap | null;
};

const initialState: UserState = {
  id: '',
  firstName: '',
  lastName: '',
  email: '',
  role: null,
  authProvider: '',
  token: undefined,
  refreshToken: undefined,
  preferredLanguage: 'en',
  permissions: null
};

const user = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setUser: (state, action: PayloadAction<Partial<UserState> | null>) => {
      const next = { ...state, ...action.payload };
      if (next.id) {
        Sentry.setUser({ id: next.id, role: next.role?.slug });
      }
      return next;
    },
    clearUser: (
      state,
      action: PayloadAction<{
        isRedirect: boolean;
        isForceClear: boolean;
      }>
    ) => {
      if (action.payload.isForceClear) {
        tokenStorage.clearTokens();
      }
      if (action.payload.isRedirect) {
        return state;
      }
      Sentry.setUser(null);
      return {
        ...initialState,
        token: undefined,
        refreshToken: undefined
      };
    }
  }
});

export const currentUser = (state: { user: UserState }) => state.user;

export const { setUser, clearUser } = user.actions;
export default user.reducer;
