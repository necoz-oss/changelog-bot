'use client';

type SiteHeaderProps = {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onToggleTheme: () => void;
};

export function SiteHeader({
  sidebarOpen,
  onToggleSidebar,
  onToggleTheme,
}: SiteHeaderProps) {
  return (
    <header className='topbar'>
      <div className='topbar-start'>
        <button
          className='sidebar-toggle icon-button'
          type='button'
          aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          aria-expanded={sidebarOpen}
          aria-controls='docs-sidebar'
          onClick={onToggleSidebar}
        >
          <span className='hamburger' aria-hidden='true'>
            <span />
            <span />
            <span />
          </span>
        </button>
        <h1 className='site-title'>
          <a
            className='brand'
            href='#home'
            aria-label='changelog-bot docs home'
          >
            <img src='/ChangelogBot_logo02.svg' alt='changelog-bot' />
            <span>docs</span>
          </a>
        </h1>
      </div>
      <div className='topbar-links'>
        <a href='https://github.com/necoz-oss/changelog-bot'>GitHub</a>
        <button
          className='icon-button theme-toggle'
          type='button'
          onClick={onToggleTheme}
          aria-label='Toggle color theme'
        >
          <span aria-hidden='true'>◐</span>
        </button>
      </div>
    </header>
  );
}
