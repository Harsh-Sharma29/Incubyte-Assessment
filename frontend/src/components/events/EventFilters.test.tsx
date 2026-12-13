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

  it('renders Category as a dropdown list including dynamic options and supports quick All/category chips', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    const onClear = vi.fn();

    render(
      <EventFilters
        activeFilters={{ category: 'Conference', name: 'Summit' }}
        loading={false}
        availableCategories={['Meetup', 'Conference']}
        onSearch={onSearch}
        onClear={onClear}
      />,
    );

    const categorySelect = screen.getByLabelText(/category/i);
    expect(categorySelect.tagName).toBe('SELECT');
    expect(screen.getByRole('option', { name: /all categories/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Meetup events' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Theatre events' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^#?workshop$/i }));
    expect(onSearch).toHaveBeenLastCalledWith({
      category: 'Workshop',
      name: 'Summit',
    });

    await user.click(screen.getByRole('button', { name: /^all$/i }));
    expect(onSearch).toHaveBeenLastCalledWith({
      name: 'Summit',
    });
  });
});
