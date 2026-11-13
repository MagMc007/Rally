import { createSlice, PayloadAction } from '@reduxjs/toolkit';

/**
 * Ephemeral client state governing authentication navigation and session expiry notices.
 */
export interface AuthState {
  redirectAfterLogin: string | null;
  sessionExpired: boolean;
}

const initialState: AuthState = {
  redirectAfterLogin: null,
  sessionExpired: false,
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    /**
     * Stores the destination path the user attempted to access before redirecting to login.
     * @param state Current slice state
     * @param action Target path string or null to clear
     */
    setRedirectAfterLogin(state, action: PayloadAction<string | null>) {
      state.redirectAfterLogin = action.payload;
    },

    /**
     * Flags whether the user's session expired and triggers the re-authentication modal.
     * @param state Current slice state
     * @param action Boolean indicating expired status
     */
    setSessionExpired(state, action: PayloadAction<boolean>) {
      state.sessionExpired = action.payload;
    },

    /**
     * Clears all ephemeral authentication state back to initial values.
     * @param state Current slice state
     */
    resetAuthState(state) {
      state.redirectAfterLogin = null;
      state.sessionExpired = false;
    },
  },
});

export const { setRedirectAfterLogin, setSessionExpired, resetAuthState } = authSlice.actions;
export default authSlice.reducer;
