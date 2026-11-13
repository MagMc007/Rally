import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { User } from '@/types/common';

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  sessionExpired: boolean;
}

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  sessionExpired: false,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<{ user: User }>) {
      state.user = action.payload.user;
      state.isAuthenticated = true;
      state.sessionExpired = false;
    },
    setSessionExpired(state, action: PayloadAction<boolean>) {
      state.sessionExpired = action.payload;
      if (action.payload) {
        state.isAuthenticated = false;
      }
    },
    clearCredentials(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.sessionExpired = false;
    },
  },
});

export const { setCredentials, setSessionExpired, clearCredentials } = authSlice.actions;
export default authSlice.reducer;

