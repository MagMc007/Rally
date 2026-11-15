'use client';

import { useEffect, useSyncExternalStore } from 'react';

function subscribeToTheme(callback: () => void): () => void {
  window.addEventListener('storage', callback);
  return () => window.removeEventListener('storage', callback);
}

function getThemeSnapshot(): 'dark' | 'light' {
  if (typeof window === 'undefined') return 'dark';
  const saved = localStorage.getItem('rally-theme');
  return saved === 'light' ? 'light' : 'dark';
}

function getServerSnapshot(): 'dark' | 'light' {
  return 'dark';
}

/**
 * Reactive theme state hook managing dark and light theme transitions.
 * Synchronizes with DOM document attributes and localStorage.
 *
 * @returns {{ theme: 'dark' | 'light'; toggleTheme: () => void }} Current theme state and toggle function
 */
export function useTheme(): {
  theme: 'dark' | 'light';
  toggleTheme: () => void;
} {
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerSnapshot);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('rally-theme', nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.dispatchEvent(new Event('storage'));
  };

  return { theme, toggleTheme };
}

