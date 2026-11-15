import React from 'react';
import { PublicNavbar } from './PublicNavbar';

/**
 * Public shell header wrapper delegating to PublicNavbar with session-aware navigation.
 *
 * @returns {React.ReactElement} Shell header
 */
export function Header(): React.ReactElement {
  return <PublicNavbar />;
}

