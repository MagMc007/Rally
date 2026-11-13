'use client';

import React from 'react';
import { AuthSplitView } from './AuthSplitView';

/**
 * Authentication login form view matching the reference split design.
 *
 * @returns {React.ReactElement} Login split view
 */
export function LoginForm(): React.ReactElement {
  return <AuthSplitView initialMode="login" />;
}
