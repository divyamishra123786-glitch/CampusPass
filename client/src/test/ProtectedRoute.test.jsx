import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '../components/ProtectedRoute';

const mockUseAuth = vi.fn();

vi.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

function renderRoutes(initialPath = '/my-tickets', role = null) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/" element={<div>Public Home</div>} />
        <Route path="/login" element={<div>Login Page</div>} />
        <Route
          path="/my-tickets"
          element={
            <ProtectedRoute role={role}>
              <div>Protected Content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users to /login', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: false });
    renderRoutes('/my-tickets');
    expect(screen.getByText('Login Page')).toBeInTheDocument();
  });

  it('renders children for authenticated user', () => {
    mockUseAuth.mockReturnValue({ user: { name: 'Alex', role: 'student' }, loading: false });
    renderRoutes('/my-tickets');
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('redirects student away from organizer-only route', () => {
    mockUseAuth.mockReturnValue({ user: { name: 'Alex', role: 'student' }, loading: false });
    renderRoutes('/my-tickets', 'organizer');
    expect(screen.getByText('Public Home')).toBeInTheDocument();
  });

  it('renders organizer-only route for organizer user', () => {
    mockUseAuth.mockReturnValue({ user: { name: 'Maya', role: 'organizer' }, loading: false });
    renderRoutes('/my-tickets', 'organizer');
    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });

  it('renders loading skeleton while auth state is loading', () => {
    mockUseAuth.mockReturnValue({ user: null, loading: true });
    const { container } = renderRoutes('/my-tickets');
    expect(container.querySelector('.skeleton')).toBeInTheDocument();
  });
});
