'use client';

import { useState } from 'react';

const navigation = [
  'Home',
  'Introduction',
  'Setup',
  'Usage',
  'Configuration',
  'Guides',
];

function renderCodeLine(line: string, mode: 'cli' | 'yaml') {
  if (mode === 'yaml') {
    const keyMatch = line.match(/^(\s*(?:-\s+)?)([\w-]+:)(.*)$/);
    if (!keyMatch) return line;

    const [, indentation, key, value] = keyMatch;
    return (
      <>
        {indentation}
        <span className='token-key'>{key}</span>
        {value
          .replace(/('[^']*')/g, '\u0000$1\u0000')
          .split('\u0000')
          .map((part, index) =>
            part.startsWith("'") ? (
              <span className='token-string' key={index}>
                {part}
              </span>
            ) : (
              part
            ),
          )}
      </>
    );
  }

  const cliTokenPattern =
    /(pnpm dlx|@nyaomaru\/changelog-bot@[^\s]+|--[\w-]+|\bHEAD\b|\b\d+\.\d+\.\d+(?:-[\w.]+)?\b)/g;
  return line.split(cliTokenPattern).map((part, index) => {
    if (part === 'pnpm dlx')
      return (
        <span className='token-command' key={index}>
          {part}
        </span>
      );
    if (part.startsWith('@nyaomaru/'))
      return (
        <span className='token-package' key={index}>
          {part}
        </span>
      );
    if (part.startsWith('--'))
      return (
        <span className='token-flag' key={index}>
          {part}
        </span>
      );
    if (part === 'HEAD' || /^\d+\.\d+\.\d/.test(part))
      return (
        <span className='token-string' key={index}>
          {part}
        </span>
      );
    return part;
  });
}

type DocsShellProps = {
  cliExample: string;
  actionExample: string;
  releaseExample: string;
};

export function DocsShell({
  cliExample,
  actionExample,
  releaseExample,
}: DocsShellProps) {
  const [activeTab, setActiveTab] = useState<'CLI' | 'GitHub Action'>('CLI');
  const [copied, setCopied] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const code = activeTab === 'CLI' ? cliExample : actionExample;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function toggleTheme() {
    const root = document.documentElement;
    const nextTheme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = nextTheme;
    window.localStorage.setItem('theme', nextTheme);
  }

  return (
    <div className='site-frame'>
      <header className='topbar'>
        <div className='topbar-start'>
          <button
            className='sidebar-toggle icon-button'
            type='button'
            aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            aria-expanded={sidebarOpen}
            aria-controls='docs-sidebar'
            onClick={() => setSidebarOpen(!sidebarOpen)}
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
            onClick={toggleTheme}
            aria-label='Toggle color theme'
          >
            <span aria-hidden='true'>◐</span>
          </button>
        </div>
      </header>

      <div className='page-layout'>
        <aside
          id='docs-sidebar'
          className={`sidebar${sidebarOpen ? ' is-open' : ''}`}
          aria-label='Documentation'
          aria-hidden={!sidebarOpen}
          inert={!sidebarOpen}
        >
          <p className='sidebar-label'>Documentation</p>
          <nav>
            {navigation.map((item, index) =>
              index === 0 ? (
                <a
                  className='nav-item active'
                  href='#home'
                  key={item}
                  onClick={() => setSidebarOpen(false)}
                >
                  {item}
                </a>
              ) : (
                <span
                  className='nav-item disabled'
                  aria-disabled='true'
                  key={item}
                >
                  {item}
                  <span className='soon'>Soon</span>
                </span>
              ),
            )}
          </nav>
          <div className='sidebar-footer'>
            <span className='status-dot' />
            <span>changelog-bot</span>
            <span className='version'>v0.14.1</span>
          </div>
        </aside>

        {sidebarOpen && (
          <button
            className='scrim'
            aria-label='Close navigation'
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <main className='main-content' id='home'>
          <section className='hero' aria-labelledby='hero-title'>
            <img
              className='hero-logo'
              src='/ChangelogBot_logo01.svg'
              alt='changelog-bot'
            />
            <p className='hero-title' id='hero-title'>
              Releases should feel exciting, not tedious.
            </p>
            <p className='hero-description'>
              Turn Git history, pull requests, and release notes into a readable
              changelog. Preview locally or automate it with GitHub Actions.
            </p>
          </section>

          <section
            className='content-section quick-start'
            aria-labelledby='quick-start-title'
          >
            <div className='section-heading'>
              <h2 id='quick-start-title'>Quick Start</h2>
            </div>
            <p className='section-description'>
              Preview a changelog with the current published release. This runs
              without AI and does not write to your repository.
            </p>
            <div className='code-card'>
              <div className='code-toolbar'>
                <div
                  className='tabs'
                  role='tablist'
                  aria-label='Quick start example'
                >
                  {(['CLI', 'GitHub Action'] as const).map((tab) => (
                    <button
                      key={tab}
                      className={`tab${activeTab === tab ? ' selected' : ''}`}
                      type='button'
                      role='tab'
                      aria-selected={activeTab === tab}
                      onClick={() => {
                        setActiveTab(tab);
                        setCopied(false);
                      }}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
                <button
                  className='copy-button'
                  type='button'
                  onClick={copyCode}
                  aria-label='Copy example'
                >
                  <span aria-hidden='true'>▢</span> {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre
                className={`code-block${activeTab === 'CLI' ? ' cli' : ''}`}
                role='tabpanel'
                aria-label={`${activeTab} code example`}
              >
                <code>
                  {code.split('\n').map((line, index) => (
                    <span className='code-line' key={index}>
                      {renderCodeLine(
                        line,
                        activeTab === 'CLI' ? 'cli' : 'yaml',
                      )}
                      <br />
                    </span>
                  ))}
                </code>
              </pre>
            </div>
          </section>

          <section
            className='content-section example-section'
            aria-labelledby='example-title'
          >
            <div className='section-heading'>
              <h2 id='example-title'>Example Output</h2>
            </div>
            <p className='section-description'>
              A generated release entry with a version comparison and a link
              back to its source pull request.
            </p>
            <div className='output-card'>
              <div className='output-label'>
                <span className='file-icon' aria-hidden='true'>
                  ◫
                </span>{' '}
                CHANGELOG.md
              </div>
              <pre className='markdown-block'>
                <code>{releaseExample}</code>
              </pre>
            </div>
          </section>
          <footer className='page-footer'>
            <span>Built by Necoz</span>
            <a href='https://github.com/necoz-oss/changelog-bot'>GitHub ↗</a>
          </footer>
        </main>
      </div>
    </div>
  );
}
