
import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, Menu, X, LogOut, User, Settings2 } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import SearchBar from './SearchBar';
import WatchlistNavLink from './WatchlistNavLink';
import NotificationBell from './NotificationBell';
import ProviderSettings from './ProviderSettings';
import { useAuth } from '@/hooks/useAuth';

const Navbar: React.FC = () => {
  const location = useLocation();
  const { user, logOut: signOut } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const isMobile = useIsMobile();
  const [searchOpen, setSearchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 30);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  // Close user menu on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const navigation = [
    { name: 'Home', href: '/' },
    { name: 'Movies', href: '/movies' },
    { name: 'TV Shows', href: '/tv-shows' },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-500"
      style={scrolled ? {
        background: 'rgba(8, 12, 20, 0.72)',
        backdropFilter: 'blur(28px) saturate(200%)',
        WebkitBackdropFilter: 'blur(28px) saturate(200%)',
        borderBottom: '1px solid rgba(255,255,255,0.07)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.08)',
      } : {
        background: 'linear-gradient(to bottom, rgba(0,0,0,0.55) 0%, transparent 100%)',
      }}
    >
      <div className="px-6 md:px-12 mx-auto">
        <div className="flex items-center justify-between h-16">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/logo.png"
              alt="VeloFlix"
              className="h-8 w-auto object-contain"
              draggable={false}
            />
            <span className="text-xl font-black tracking-tighter text-white">
              Halo<span style={{ color: '#a855f7' }}>Flix</span>
            </span>
          </Link>

          {/* Desktop nav links */}
          <div className="hidden md:flex items-center gap-0.5">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={`
                  relative px-4 py-2 text-sm font-medium transition-colors duration-150
                  ${isActive(item.href)
                    ? 'text-white'
                    : 'text-white/55 hover:text-white/90'}
                `}
              >
                {item.name}
                {isActive(item.href) && (
                  <span
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 rounded-full w-4"
                    style={{ background: 'rgba(255,255,255,0.8)' }}
                  />
                )}
              </Link>
            ))}
          </div>

          {/* Right side actions */}
          <div className="flex items-center gap-2">
            <WatchlistNavLink />
            <NotificationBell />

            {/* Server settings */}
            <button
              onClick={() => setSettingsOpen(true)}
              className="p-2 rounded-full text-white/70 hover:text-white transition-all duration-200"
              style={{ background: 'transparent' }}
              aria-label="Server settings"
            >
              <Settings2 size={18} />
            </button>

            {/* Search button */}
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2 rounded-full text-white/70 hover:text-white transition-all duration-200"
              style={{ background: searchOpen ? 'rgba(255,255,255,0.10)' : 'transparent' }}
              aria-label="Search"
            >
              <Search size={18} />
            </button>

            {/* User avatar */}
            {user && (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setShowUserMenu((v) => !v)}
                  className="flex items-center justify-center w-8 h-8 rounded-full overflow-hidden transition-all duration-200 hover:ring-2 hover:ring-purple-400/60"
                  style={{
                    border: '1.5px solid rgba(168,85,247,0.5)',
                    boxShadow: '0 0 12px rgba(168,85,247,0.25)',
                  }}
                  aria-label="User menu"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt="avatar"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                        (e.currentTarget.nextSibling as HTMLElement | null)?.style?.removeProperty('display');
                      }}
                    />
                  ) : null}
                  <span
                    className="text-xs font-bold text-white w-full h-full flex items-center justify-center"
                    style={{
                      display: user.photoURL ? 'none' : 'flex',
                      background: 'linear-gradient(135deg, #7c3aed, #a855f7)',
                    }}
                  >
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </span>
                </button>

                {/* Dropdown */}
                {showUserMenu && (
                  <div
                    className="absolute right-0 mt-3 w-56 rounded-2xl py-2 z-50 overflow-hidden"
                    style={{
                      background: 'rgba(12, 15, 28, 0.85)',
                      backdropFilter: 'blur(32px) saturate(200%)',
                      WebkitBackdropFilter: 'blur(32px) saturate(200%)',
                      border: '1px solid rgba(255,255,255,0.10)',
                      boxShadow: '0 20px 60px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.12)',
                    }}
                  >
                    {/* Specular top highlight */}
                    <div className="absolute top-0 left-4 right-4 h-px" style={{ background: 'rgba(255,255,255,0.18)' }} />

                    <div className="px-4 pt-3 pb-3 flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 overflow-hidden"
                        style={{ border: '1px solid rgba(168,85,247,0.4)' }}
                      >
                        {user.photoURL ? (
                          <img src={user.photoURL} referrerPolicy="no-referrer" alt="avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-xs font-bold text-white" style={{ background: 'linear-gradient(135deg,#7c3aed,#a855f7)', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {(user.displayName || user.email || 'U')[0].toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">{user.displayName || 'User'}</p>
                        <p className="text-xs text-white/40 truncate">{user.email}</p>
                      </div>
                    </div>

                    <div className="mx-3 my-1 h-px" style={{ background: 'rgba(255,255,255,0.07)' }} />

                    <button
                      onClick={() => { signOut(); setShowUserMenu(false); }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-400 hover:text-red-300 transition-colors"
                      style={{ background: 'transparent' }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
                      onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                    >
                      <LogOut size={15} />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Mobile hamburger */}
            <div className="md:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 rounded-full text-white/70 hover:text-white transition-all"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      {mobileMenuOpen && (
        <div
          className="md:hidden overflow-hidden animate-slide-down"
          style={{
            background: 'rgba(8,12,20,0.90)',
            backdropFilter: 'blur(28px)',
            WebkitBackdropFilter: 'blur(28px)',
            borderTop: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <div className="px-4 py-4 space-y-1">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive(item.href)
                    ? 'text-white bg-white/10'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.name}
              </Link>
            ))}
            <Link
              to="/watchlist"
              className={`flex items-center px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                isActive('/watchlist')
                  ? 'text-white bg-white/10'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              My Watchlist
            </Link>
          </div>
        </div>
      )}

      {/* Search bar */}
      {searchOpen && (
        <div
          className="py-4 px-6 md:px-12 animate-slide-down"
          style={{
            background: 'rgba(8,12,20,0.90)',
            backdropFilter: 'blur(28px)',
            WebkitBackdropFilter: 'blur(28px)',
            borderTop: '1px solid rgba(255,255,255,0.07)',
          }}
        >
          <SearchBar onClose={() => setSearchOpen(false)} />
        </div>
      )}

      <ProviderSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </nav>
  );
};

export default Navbar;
