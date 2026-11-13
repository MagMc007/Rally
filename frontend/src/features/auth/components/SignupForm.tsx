'use client';

import React from 'react';
import { AuthSplitView } from './AuthSplitView';

/**
 * Authentication signup form view matching the reference split design.
 *
 * @returns {React.ReactElement} Signup split view
 */
export function SignupForm(): React.ReactElement {
  return <AuthSplitView initialMode="signup" />;
}
