import { Link, useLocation } from 'react-router-dom'
import { getCurrentUser, getMyNotifications, getMyProfile, getUnreadNotifications, isAuthenticated, logout } from '../services/AuthService'
import { useEffect, useState } from 'react'
import '../styles/Navbar.css'

function ThemeToggleButton({ theme, onToggle, mobile = false }) {
  const nextThemeLabel = theme === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'
  return (
    <button
      type="button"
      className={`theme-toggle ${mobile ? 'mobile-theme-toggle' : 'desktop-theme-toggle'}`}
      title={nextThemeLabel}
      aria-label={nextThemeLabel}
      onClick={onToggle}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {theme === 'light'
          ? <path d="M20.2 15.7A8.5 8.5 0 0 1 8.3 3.8 8.5 8.5 0 1 0 20.2 15.7Z" />
          : <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>}
      </svg>
    </button>
  )
}

export default function Navbar() {
  const location = useLocation()
  const authenticated = isAuthenticated()
  const [user, setUser] = useState(getCurrentUser())
  const [notifications, setNotifications] = useState([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState('light')
  const unreadNotifications = getUnreadNotifications(notifications)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    function refreshUser() {
      getMyProfile().then(setUser).catch((error) => console.error(error))
    }
    function refreshNotifications() {
      getMyNotifications().then(setNotifications).catch((error) => console.error(error))
    }
    function handleNotificationsRead() {
      setNotifications((current) => [...current])
      refreshNotifications()
    }
    if (authenticated) {
      refreshUser()
      refreshNotifications()
      window.addEventListener('user-profile-updated', refreshUser)
      window.addEventListener('user-profile-updated', refreshNotifications)
      window.addEventListener('notifications-read', handleNotificationsRead)
    }
    return () => {
      window.removeEventListener('user-profile-updated', refreshUser)
      window.removeEventListener('user-profile-updated', refreshNotifications)
      window.removeEventListener('notifications-read', handleNotificationsRead)
    }
  }, [authenticated, location.pathname])

  return (
    <header className="topbar">
      <div className="navbar-inner">
        <Link className="brand" to="/">Playtesting<span>.</span></Link>
        <div className="navbar-mobile-controls">
          <ThemeToggleButton
            theme={theme}
            mobile
            onToggle={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
          />
          {authenticated && (
            <span className="user-badge mobile-user-badge">
              {user?.username || 'Usuario'} {user?.role === 'TESTER' && <strong>{user?.points ?? 0} pts</strong>} <strong>{user?.role || 'TESTER'}</strong>
            </span>
          )}
          <button
            type="button"
            className={`mobile-nav-toggle${menuOpen ? ' is-open' : ''}`}
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
        {authenticated ? (
          <nav id="primary-navigation" className={`authenticated-nav${menuOpen ? ' nav-open' : ''}`} aria-label="Navegación principal">
            {user?.role === 'ADMIN' ? (
              <>
                <Link to="/admin" onClick={() => setMenuOpen(false)}>Panel Admin</Link>
                <Link to="/catalog" onClick={() => setMenuOpen(false)}>Catálogo / Juegos</Link>
                <Link to="/leaderboard" onClick={() => setMenuOpen(false)}>Ranking Testers</Link>
                <Link to="/profile" onClick={() => setMenuOpen(false)}>Mi Perfil</Link>
              </>
            ) : (
              <>
                <Link to="/catalog" onClick={() => setMenuOpen(false)}>{user?.role === 'CREATOR' ? 'Mis Juegos' : 'Explorar Juegos'}</Link>
                {user?.role === 'CREATOR' && <Link to="/create-game" onClick={() => setMenuOpen(false)}>Publicar Juego</Link>}
                {user?.role === 'CREATOR' && <Link to="/create-form" onClick={() => setMenuOpen(false)}>Crear Formulario</Link>}
                {user?.role === 'CREATOR' && <Link to="/creator/metrics" onClick={() => setMenuOpen(false)}>Mis métricas</Link>}
                <Link to="/leaderboard" onClick={() => setMenuOpen(false)}>Ranking Testers</Link>
                <Link to="/profile" onClick={() => setMenuOpen(false)}>Mi Perfil</Link>
              </>
            )}
            {user?.role === 'TESTER' && (
              <Link className="notification-badge" to="/profile" onClick={() => setMenuOpen(false)}>
                Avisos{unreadNotifications.length > 0 ? ` ${unreadNotifications.length}` : ''}
              </Link>
            )}
            <span className="user-badge">
              {user?.username || 'Usuario'} {user?.role === 'TESTER' && <strong>{user?.points ?? 0} pts</strong>} <strong>{user?.role || 'TESTER'}</strong>
            </span>
            <ThemeToggleButton
              theme={theme}
              onToggle={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
            />
            <button type="button" className="nav-logout" onClick={logout}>Cerrar Sesión</button>
          </nav>
        ) : (
          <div id="primary-navigation" className={`public-nav${menuOpen ? ' public-nav-open' : ''}`}>
            <nav className="public-links" aria-label="Navegación principal">
              <a href="/#como-funciona" onClick={() => setMenuOpen(false)}>Cómo funciona</a>
              <a href="/#creadores" onClick={() => setMenuOpen(false)}>Para Creadores</a>
              <a href="/#testers" onClick={() => setMenuOpen(false)}>Para Testers</a>
              <a href="/#acerca-de" onClick={() => setMenuOpen(false)}>Acerca de</a>
              <a href="/#privacidad" onClick={() => setMenuOpen(false)}>Privacidad</a>
            </nav>
            <nav className="public-actions" aria-label="Acceso a la cuenta">
              <Link to="/login" onClick={() => setMenuOpen(false)}>Ingresar</Link>
              <Link className="button primary" to="/register" onClick={() => setMenuOpen(false)}>Registrarse</Link>
              <ThemeToggleButton
                theme={theme}
                onToggle={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
              />
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
