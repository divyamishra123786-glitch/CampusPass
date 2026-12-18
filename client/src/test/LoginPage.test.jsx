import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { ToastProvider } from '../context/ToastContext';

const mockLogin = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    login: mockLogin,
    user: null,
    loading: false,
  }),
}));

function renderLogin(initialEntries = ['/login']) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/my-tickets" element={<div>My Tickets Destination</div>} />
          <Route path="/" element={<div>Home Destination</div>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    mockLogin.mockReset();
  });

  it('renders email and password fields', () => {
    renderLogin();
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('shows inline validation error for invalid email', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'not-an-email');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('shows inline validation error when password is empty', async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'student@campus.edu');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/enter your password/i);
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('submits valid credentials and redirects back', async () => {
    const user = userEvent.setup();
    mockLogin.mockResolvedValue({ name: 'Alex', role: 'student' });

    renderLogin([{ pathname: '/login', state: { from: { pathname: '/my-tickets' } } }]);

    await user.type(screen.getByLabelText(/email/i), 'alex@campus.edu');
    await user.type(screen.getByLabelText(/password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(mockLogin).toHaveBeenCalledWith({
      email: 'alex@campus.edu',
      password: 'Password123',
    });
    expect(await screen.findByText('My Tickets Destination')).toBeInTheDocument();
  });

  it('displays API error message when login fails', async () => {
    const user = userEvent.setup();
    mockLogin.mockRejectedValue(new Error('Invalid email or password'));

    renderLogin();

    await user.type(screen.getByLabelText(/email/i), 'alex@campus.edu');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });
});
