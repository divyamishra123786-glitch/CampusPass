import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TicketCard } from '../components/TicketCard';

const futureStart = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
const futureEnd = new Date(Date.now() + 50 * 3600 * 1000).toISOString();

const sampleEvent = {
  _id: '507f1f77bcf86cd799439011',
  title: 'Midnight Hackathon',
  category: 'Tech',
  venue: 'Engineering Atrium',
  startsAt: futureStart,
  endsAt: futureEnd,
  capacity: 100,
  registeredCount: 40,
  seatsLeft: 60,
  accent: '#ff9f1c',
};

describe('TicketCard', () => {
  it('renders event details, seats left, and ADMIT ONE stub', () => {
    render(
      <MemoryRouter>
        <TicketCard event={sampleEvent} />
      </MemoryRouter>
    );

    expect(screen.getByText('Midnight Hackathon')).toBeInTheDocument();
    expect(screen.getByText('Tech')).toBeInTheDocument();
    expect(screen.getByText('Engineering Atrium')).toBeInTheDocument();
    expect(screen.getByText('60 seats left')).toBeInTheDocument();
    expect(screen.getByText('ADMIT ONE')).toBeInTheDocument();
  });

  it('shows Sold out when seatsLeft is 0', () => {
    render(
      <MemoryRouter>
        <TicketCard event={{ ...sampleEvent, registeredCount: 100, seatsLeft: 0 }} />
      </MemoryRouter>
    );

    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });

  it('shows Ended when event endsAt is in the past', () => {
    const pastStart = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
    const pastEnd = new Date(Date.now() - 2 * 3600 * 1000).toISOString();

    render(
      <MemoryRouter>
        <TicketCard event={{ ...sampleEvent, startsAt: pastStart, endsAt: pastEnd }} />
      </MemoryRouter>
    );

    expect(screen.getByText('Ended')).toBeInTheDocument();
  });

  it('renders QR stub without revealing ticket code in img alt text', () => {
    const registration = {
      _id: '507f1f77bcf86cd799439022',
      ticketCode: 'SECRET9988',
      checkedInAt: null,
    };

    render(
      <MemoryRouter>
        <TicketCard event={sampleEvent} registration={registration} />
      </MemoryRouter>
    );

    const qrImg = screen.getByRole('img');
    expect(qrImg).toHaveAttribute('src', '/api/registrations/507f1f77bcf86cd799439022/qr');
    expect(qrImg.getAttribute('alt')).not.toContain('SECRET9988');
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText('SECRET9988')).toBeInTheDocument();
  });

  it('shows Checked in status when checkedInAt is present', () => {
    const registration = {
      _id: '507f1f77bcf86cd799439022',
      ticketCode: 'CHECKED123',
      checkedInAt: new Date().toISOString(),
    };

    render(
      <MemoryRouter>
        <TicketCard event={sampleEvent} registration={registration} />
      </MemoryRouter>
    );

    expect(screen.getByText('Checked in')).toBeInTheDocument();
  });
});
