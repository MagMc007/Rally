import React from 'react';

const MARK_COLORS = [
  '#ff4d4d', '#ff9a2e', '#ffd21f', '#a6e22e', '#3ddc84', '#1ed6a0',
  '#22c3e6', '#3b7bff', '#6a5cff', '#9b5cff', '#d44cff', '#ff4d8d',
];

export interface LogoMarkProps {
  className?: string;
}

/**
 * Rally brand signature logo mark rendering 12 rotated rainbow petal rays.
 *
 * @param {LogoMarkProps} props Visual styling properties
 * @returns {React.ReactElement} Scalable SVG brand mark
 */
export function LogoMark({ className }: LogoMarkProps): React.ReactElement {
  return (
    <span className={`mark ${className || ''}`} aria-hidden="true">
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        {MARK_COLORS.map((color, index) => (
          <rect
            key={index}
            x="46"
            y="5"
            width="9"
            height="24"
            rx="4.5"
            fill={color}
            transform={`rotate(${index * 30} 50 50) rotate(18 50.5 17)`}
          />
        ))}
      </svg>
    </span>
  );
}
