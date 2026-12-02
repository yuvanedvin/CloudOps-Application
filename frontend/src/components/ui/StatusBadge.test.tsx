import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { StatusBadge } from './StatusBadge';

describe('StatusBadge', () => {
  it('renders a friendly label for a known status', () => {
    render(<StatusBadge status="SUCCEEDED" />);
    expect(screen.getByText('SUCCEEDED')).toBeInTheDocument();
    expect(screen.getByText('SUCCEEDED')).toHaveClass('badge-green');
  });

  it('falls back to the slate style for an unknown status', () => {
    render(<StatusBadge status="UNKNOWN" />);
    expect(screen.getByText('UNKNOWN')).toHaveClass('badge-slate');
  });
});
