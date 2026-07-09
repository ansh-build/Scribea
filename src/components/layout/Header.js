'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from '@/context/ThemeContext';
import {
  Sun, Moon, Mic, Home, Search, Menu, X,
  FileText, BrainCircuit, BarChart2, User, Sparkles,
  BookOpen, MessageSquare, Settings, Key, Save
} from 'lucide-react';
import { useState, useEffect } from 'react';

export default function Header() {
  const { theme, toggleTheme } = useTheme();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [groqKey, setGroqKey] = useState('');

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      setGroqKey(localStorage.getItem('groq_api_key') || '');
    }
  }, []);

  const handleSaveSettings = () => {
    localStorage.setItem('groq_api_key', groqKey.trim());
    setSettingsOpen(false);
  };

  const navItems = [
    { href: '/', label: 'Home Center', icon: Home },
    { href: '/record', label: 'Record Class', icon: Mic },
    { href: '/library', label: 'Lecture Library', icon: BookOpen },
    { href: '/chat', label: 'AI Chat', icon: MessageSquare },
  ];

  return (
    <>
      {/* Mobile Top Header (only visible on mobile) */}
      <div
        className="mobile-header"
        style={{
          display: 'none',
          position: 'sticky',
          top: 0,
          zIndex: 49,
          background: 'var(--glass-bg)',
          backdropFilter: 'blur(var(--glass-blur))',
          WebkitBackdropFilter: 'blur(var(--glass-blur))',
          borderBottom: '1px solid var(--glass-border)',
          height: '60px',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          width: '100%',
        }}
      >
        <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <img
            src="/logo-icon.png"
            alt="SCRIBEA"
            style={{
              height: '24px',
              width: 'auto',
              objectFit: 'contain',
            }}
          />
          <img
            src="/logo-text.png"
            alt="SCRIBEA"
            style={{
              height: '14px',
              width: 'auto',
              objectFit: 'contain',
              marginLeft: '2px',
            }}
          />
        </Link>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className="btn-icon"
            style={{ width: '36px', height: '36px', borderRadius: '8px' }}
            onClick={() => setSettingsOpen(true)}
            title="Settings"
          >
            <Settings size={16} />
          </button>
          <button
            className="btn-icon"
            style={{ width: '36px', height: '36px', borderRadius: '8px' }}
            onClick={() => setSidebarOpen(true)}
            title="Menu"
          >
            <Menu size={18} />
          </button>
        </div>
      </div>


      {/* Overlay backdrop for mobile when sidebar is open */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.4)',
            backdropFilter: 'blur(4px)',
            zIndex: 48,
          }}
        />
      )}

      {/* Sidebar navigation panel */}
      <aside
        className={`sidebar ${sidebarOpen ? 'open' : ''}`}
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '24px 16px',
        }}
      >
        {/* Top block */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Logo block */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Link href="/" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '10px' }}>
              <img
                src="/logo-icon.png"
                alt="SCRIBEA"
                style={{
                  height: '28px',
                  width: 'auto',
                  objectFit: 'contain',
                }}
              />
              <img
                src="/logo-text.png"
                alt="SCRIBEA"
                style={{
                  height: '16px',
                  width: 'auto',
                  objectFit: 'contain',
                  marginLeft: '2px',
                }}
              />
            </Link>

            {/* Mobile close button */}
            <button
              className="btn-icon mobile-only"
              style={{ display: 'none', width: '32px', height: '32px' }}
              onClick={() => setSidebarOpen(false)}
            >
              <X size={16} />
            </button>
          </div>

          {/* Navigation Links */}
          <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '12px 16px',
                    borderRadius: '12px',
                    textDecoration: 'none',
                    fontSize: '14px',
                    fontWeight: isActive ? '600' : '500',
                    color: isActive ? 'var(--bg-primary)' : 'var(--text-secondary)',
                    background: isActive
                      ? 'linear-gradient(135deg, var(--accent-start), var(--accent-mid))'
                      : 'transparent',
                    boxShadow: isActive ? '0 4px 12px rgba(0, 0, 0, 0.15)' : 'none',
                    transition: 'all 0.3s ease',
                  }}
                >
                  <Icon size={16} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom block */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Pro badge */}
          <div className="glass-card" style={{
            padding: '12px',
            borderRadius: '12px',
            background: 'rgba(124, 58, 237, 0.05)',
            border: '1px solid rgba(124, 58, 237, 0.15)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '700', color: '#a78bfa', marginBottom: '4px' }}>
              <Sparkles size={12} />
              SCRIBEA Copilot
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: '1.4' }}>
              Unlimited transcriptions and summaries active.
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            {/* User profile details */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--bg-card)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-color)',
              }}>
                <User size={14} style={{ color: 'var(--text-secondary)' }} />
              </div>
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontSize: '12px', fontWeight: '600' }}>Personal Use</div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Classroom Mode</div>
              </div>
            </div>

            {/* Action buttons (Settings & Theme) */}
            <div style={{ display: 'flex', gap: '8px' }}>
              {/* Settings button */}
              <button
                className="btn-icon"
                onClick={() => setSettingsOpen(true)}
                style={{ width: '32px', height: '32px', borderRadius: '8px' }}
                title="Settings"
              >
                <Settings size={14} />
              </button>

              {/* Theme toggle */}
              <button
                className="btn-icon"
                onClick={toggleTheme}
                style={{ width: '32px', height: '32px', borderRadius: '8px' }}
                title={mounted ? `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode` : 'Switch theme'}
              >
                {mounted && theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              </button>
            </div>
          </div>
        </div>

      </aside>

      {/* Settings Modal */}
      {settingsOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(8px)',
          zIndex: 999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}>
          <div className="glass-card animate-fade-in" style={{
            width: '100%',
            maxWidth: '440px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '20px',
            padding: '24px',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
            boxShadow: 'var(--shadow-lg)',
          }}>
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Settings size={18} style={{ color: 'var(--text-secondary)' }} />
                <h3 style={{ fontSize: '16px', fontWeight: '700', letterSpacing: '-0.5px' }}>Branding & Settings</h3>
              </div>
              <button
                className="btn-icon"
                onClick={() => setSettingsOpen(false)}
                style={{ width: '28px', height: '28px', borderRadius: '50%' }}
              >
                <X size={14} />
              </button>
            </div>

            {/* Content */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                  Custom Groq / LLM API Key
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Key size={14} style={{ position: 'absolute', left: '12px', color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    placeholder="gsk_..."
                    value={groqKey}
                    onChange={(e) => setGroqKey(e.target.value)}
                    className="input-glass"
                    style={{ paddingLeft: '36px' }}
                  />
                </div>
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '6px', lineHeight: '1.4' }}>
                  If left empty, SCRIBEA will fall back to the system's default API key (if configured in <code>.env.local</code>). Your key is stored securely on your browser.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button
                className="btn-secondary"
                onClick={() => setSettingsOpen(false)}
                style={{ padding: '8px 16px', borderRadius: '10px', fontSize: '12px' }}
              >
                Cancel
              </button>
              <button
                className="btn-primary"
                onClick={handleSaveSettings}
                style={{ padding: '8px 16px', borderRadius: '10px', fontSize: '12px', color: 'var(--bg-primary)' }}
              >
                <Save size={12} />
                Save Keys
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
