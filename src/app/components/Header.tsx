'use client';

import { useState, useEffect } from 'react';
import {Link} from '@/i18n/routing';
import BrandLogo from './BrandLogo';
import LanguageSwitcher from './LanguageSwitcher';
import {useTranslations} from 'next-intl';

export default function Header() {
  const t = useTranslations('Index');
  const nav = useTranslations('Navigation');

  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    // 사이트 데이터를 차단한 브라우저는 localStorage 접근 자체가 예외를 던진다 → 페이지 전체가 멈추지 않게
    let stored: string | null = null;
    try { stored = localStorage.getItem('utilhub-theme'); } catch { /* 저장소 막힘 */ }
    const dark = stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
    setIsDark(dark);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    try { localStorage.setItem('utilhub-theme', next ? 'dark' : 'light'); } catch { /* 저장소 막힘 */ }
  };

  return (
    <header style={{
      position: 'sticky',
      top: 0,
      zIndex: 1000,
      width: '100%',
      height: 'var(--header-height)',
      background: 'var(--glass-bg)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      borderBottom: '1px solid var(--glass-border)',
      boxShadow: 'var(--shadow-sm)',
      display: 'flex',
      alignItems: 'center'
    }}>
      <div className="main-container" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 0,
        paddingBottom: 0,
        height: '100%'
      }}>
        <Link href="/" style={{
          fontSize: '1.25rem',
          fontWeight: 800,
          color: 'var(--primary)',
          letterSpacing: '-0.5px',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem'
        }}>
          <BrandLogo size={30} />
          {t('title')}
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <style>{`
            @media (max-width: 640px) {
              .header-feedback-text { display: none; }
              .header-feedback { padding: 0.45rem 0.6rem !important; }
            }
          `}</style>
          <button
            onClick={toggleTheme}
            aria-label={isDark ? nav('themeToLight') : nav('themeToDark')}
            style={{
              padding: '0.45rem 0.6rem',
              fontSize: '1rem',
              lineHeight: 1,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s',
            }}
            onMouseOver={e => {
              e.currentTarget.style.background = 'var(--surface-hover)';
              e.currentTarget.style.borderColor = 'var(--primary)';
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = 'var(--surface)';
              e.currentTarget.style.borderColor = 'var(--border)';
            }}
          >
            {isDark ? '☀️' : '🌙'}
          </button>
          <Link
            href="/feedback"
            className="header-feedback"
            style={{
              padding: '0.45rem 0.75rem',
              fontSize: '0.875rem',
              fontWeight: 600,
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--text-secondary)',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap',
            }}
            onMouseOver={e => {
              e.currentTarget.style.background = 'var(--surface-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
              e.currentTarget.style.borderColor = 'var(--primary)';
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = 'var(--surface)';
              e.currentTarget.style.color = 'var(--text-secondary)';
              e.currentTarget.style.borderColor = 'var(--border)';
            }}
          >
            <span>💬</span>
            <span className="header-feedback-text">{nav('feedback')}</span>
          </Link>
          <LanguageSwitcher />
        </div>
      </div>
    </header>
  );
}
