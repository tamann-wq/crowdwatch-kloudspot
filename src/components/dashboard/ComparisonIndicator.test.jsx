import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ComparisonIndicator from './ComparisonIndicator';
import StaleDataNotice from '../common/StaleDataNotice';

describe('ComparisonIndicator', () => {
  it('shows "No previous-day data" instead of inventing a percentage', () => {
    render(<ComparisonIndicator current={900} previous={null} />);
    expect(screen.getByText('No previous-day data')).toBeTruthy();
    expect(screen.queryByText(/%/)).toBeNull();
  });
  it('treats a zero baseline as no data', () => {
    render(<ComparisonIndicator current={900} previous={0} />);
    expect(screen.getByText('No previous-day data')).toBeTruthy();
  });
  it('shows the change when a baseline exists', () => {
    render(<ComparisonIndicator current={110} previous={100} />);
    expect(screen.getByText('+10%')).toBeTruthy();
    expect(screen.getByText(/vs 100 yesterday/)).toBeTruthy();
  });
});

describe('StaleDataNotice', () => {
  it('explains the stale state and offers a retry', () => {
    const onRetry = vi.fn();
    render(<StaleDataNotice updatedAt={Date.now() - 120_000} error={new Error('Network down')} onRetry={onRetry} />);
    expect(screen.getByText('Data may be outdated.')).toBeTruthy();
    expect(screen.getByText(/Network down/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
