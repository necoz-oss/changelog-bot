'use client';

import { useState } from 'react';
import { CodeTabs } from '@/components/code/code-tabs';
import { SiteHeader } from '@/components/navigation/site-header';
import { Sidebar } from '@/components/navigation/sidebar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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
        <Sidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />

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
            <CodeTabs
              items={[
                {
                  value: 'CLI',
                  code: cliExample,
                  language: 'bash',
                  codeClassName: 'cli',
                  copy: { ariaLabel: 'Copy CLI example' },
                },
                {
                  value: 'GitHub Action',
                  code: actionExample,
                  language: 'yaml',
                  copy: { ariaLabel: 'Copy GitHub Action example' },
                },
              ]}
              defaultValue='CLI'
              className='quick-start-tabs overflow-hidden'
              ariaLabel='Quick Start example'
            />
          </section>

          <section
            className='content-section example-section'
            aria-labelledby='example-title'
          >
            <div className='section-heading'>
              <h2 id='example-title'>Example Output</h2>
            </div>
            <p className='section-description'>
              A real release excerpt showing change classification and a WHY
              note extracted from release evidence.
            </p>
            <Card className='output-card overflow-hidden'>
              <CardHeader className='gap-2 border-b py-3'>
                <CardTitle className='flex items-center gap-2 text-xs font-mono'>
                  <span className='file-icon' aria-hidden='true'>
                    ◫
                  </span>
                  CHANGELOG.md
                </CardTitle>
              </CardHeader>
              <CardContent className='p-0'>
                <pre className='markdown-block'>
                  <code>{releaseExample}</code>
                </pre>
              </CardContent>
            </Card>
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
