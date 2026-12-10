import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('Frontend tooling smoke check', () => {
  it('renders the initialized application shell', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /Event Ticket Booking System/i }),
    ).toBeInTheDocument();
  });
});
