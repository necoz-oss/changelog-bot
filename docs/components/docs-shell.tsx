'use client';

import { useState, type ReactNode } from 'react';
import { SiteHeader } from '@/components/navigation/site-header';
import { Sidebar } from '@/components/navigation/sidebar';

type DocsShellProps = {
  children: ReactNode;
  currentPage: 'home' | 'introduction';
};

export function DocsShell({ children, currentPage }: DocsShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function toggleTheme() {
    const root = document.documentElement;
    const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = nextTheme;
    window.localStorage.setItem('theme', nextTheme);
  }

  return (
    <div className='site-frame'>
      <SiteHeader
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        onToggleTheme={toggleTheme}
      />

      <div className='page-layout'>
        <Sidebar
          open={sidebarOpen}
          currentPage={currentPage}
          onNavigate={() => setSidebarOpen(false)}
        />

        {sidebarOpen && (
          <button
            className='scrim'
            aria-label='Close navigation'
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <main
          className='main-content'
          id={currentPage === 'home' ? 'home' : undefined}
        >
          {children}
          <footer className='page-footer'>
            <span>Built by Necoz</span>
            <a href='https://github.com/necoz-oss/changelog-bot'>GitHub ↗</a>
          </footer>
        </main>
      </div>
    </div>
  );
}
