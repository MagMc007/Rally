import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface UiState {
  theme: 'dark' | 'light';
  mobileNavOpen: boolean;
}

const initialState: UiState = {
  theme: 'dark',
  mobileNavOpen: false,
};

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setTheme(state, action: PayloadAction<'dark' | 'light'>) {
      state.theme = action.payload;
    },
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
    },
    setMobileNavOpen(state, action: PayloadAction<boolean>) {
      state.mobileNavOpen = action.payload;
    },
  },
});

export const { setTheme, toggleTheme, setMobileNavOpen } = uiSlice.actions;
export default uiSlice.reducer;

