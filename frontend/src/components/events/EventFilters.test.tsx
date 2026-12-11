import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventFilters } from './EventFilters';

describe('EventFilters validation and state', () => {
  it('blocks reversed rupee price ranges client-side before calling onSearch', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const onClear = vi.fn();

    render(
      <EventFilters
        activeFilters={{}}
        loading={false}
        onSearch={onSearch}
        onClear={onClear}
      />,
    );

    await user.type(screen.getByLabelText(/min price/i), '2000');
    await user.type(screen.getByLabelText(/max price/i), '1000');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(screen.getByText(/minimum price cannot exceed maximum price/i)).toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('blocks reversed date ranges client-side before calling onSearch', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const onClear = vi.fn();

    render(
      <EventFilters
        activeFilters={{}}
        loading={false}
        onSearch={onSearch}
        onClear={onClear}
      />,
    );

    await user.type(screen.getByLabelText(/start date/i), '2027-10-20');
    await user.type(screen.getByLabelText(/end date/i), '2027-10-10');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(screen.getByText(/start date cannot be after end date/i)).toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();
  });
});
