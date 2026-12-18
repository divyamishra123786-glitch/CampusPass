import { NavLink, Link, useNavigate } from 'react-router-dom';
import { Moon, Sun, Ticket, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      addToast('Signed out');
      navigate('/');
    } catch {
      addToast('Could not sign out', 'error');
    }
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-link">
          <span className="brand-mark" aria-hidden="true">
            <Ticket size={14} strokeWidth={2.5} />
          </span>
          <span>CampusPass</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <NavLink to="/" end className="nav-link">
            Events
          </NavLink>
          {user && (
            <NavLink to="/my-tickets" className="nav-link">
              My tickets
            </NavLink>
          )}
          {user?.role === 'organizer' && (
            <NavLink to="/organizer" className="nav-link">
              <LayoutDashboard size={16} aria-hidden="true" />
              Organizer
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="btn-icon"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Festival night theme'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user ? (
            <>
              <span
                className="form-hint"
                style={{ fontWeight: 600, color: 'var(--text-primary)', padding: '0 0.35rem' }}
              >
                {user.name}
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLogout}
                aria-label="Sign out"
              >
                <LogOut size={16} aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary">
                Sign in
              </Link>
              <Link to="/signup" className="btn btn-primary">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
