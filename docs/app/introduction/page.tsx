import type { Metadata } from 'next';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DocsShell } from '@/components/docs-shell';

export const metadata: Metadata = {
  title: 'Introduction | changelog-bot docs',
  description: 'Why changelog-bot helps projects maintain useful changelogs.',
};

const reasons = [
  {
    title: 'Understand changes',
    description:
      'See what changed, grouped into clear release categories with context.',
  },
  {
    title: 'Upgrade with confidence',
    description:
      'Give users a clear view of what a release changes before they upgrade.',
  },
  {
    title: 'Preserve project history',
    description:
      'Keep a useful record of each release alongside the project code.',
  },
];

const workflowSources = ['Git history', 'Pull requests', 'Release notes'];

export default function IntroductionPage() {
  return (
    <DocsShell currentPage='introduction'>
      <header className='intro-page-header'>
        <h2>Why changelog-bot?</h2>
        <p className='section-description'>
          Every project deserves a changelog that explains what changed and why
          it matters.
        </p>
      </header>

      <section className='intro-section' aria-labelledby='every-project-title'>
        <div className='section-heading'>
          <h2 id='every-project-title'>Every project deserves a changelog</h2>
        </div>
        <div className='intro-value-grid'>
          {reasons.map((reason) => (
            <Card className='intro-value-card' key={reason.title}>
              <CardHeader className='intro-value-card-header'>
                <CardTitle className='intro-value-card-title'>
                  {reason.title}
                </CardTitle>
              </CardHeader>
              <CardContent className='intro-value-card-content'>
                <p>{reason.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section
        className='intro-section'
        aria-labelledby='commit-messages-title'
      >
        <div className='section-heading'>
          <h2 id='commit-messages-title'>
            Commit messages don&apos;t always tell the whole story
          </h2>
        </div>
        <p className='section-description'>
          Commit conventions help, but they depend on consistent messages and
          rarely carry all the context behind a change.
        </p>
        <ul className='intro-limitations'>
          <li>A commit title can describe what changed without saying why.</li>
          <li>Several commits can belong to one user-facing change.</li>
          <li>Not every contributor uses the same commit convention.</li>
        </ul>
      </section>

      <section className='intro-section' aria-labelledby='workflow-title'>
        <div className='section-heading'>
          <h2 id='workflow-title'>Let changelog-bot maintain your changelog</h2>
        </div>
        <p className='section-description'>
          changelog-bot automates CHANGELOG.md maintenance and prepares a
          changelog pull request for human review.
        </p>
        <ol className='intro-workflow' aria-label='Changelog-bot workflow'>
          <li className='intro-workflow-card intro-workflow-sources'>
            {workflowSources.join(' + ')}
          </li>
          <li className='intro-workflow-card intro-workflow-bot'>
            changelog-bot
          </li>
          <li className='intro-workflow-card'>Changelog PR</li>
          <li className='intro-workflow-card'>Human review</li>
        </ol>
        <p className='intro-workflow-note'>
          Generation is deterministic-first. Optional AI enrichment can add
          context and WHY notes when the available evidence supports them.
        </p>
      </section>

      <section className='intro-closing' aria-label='Summary'>
        <h2>Less manual maintenance. More time to build.</h2>
      </section>
    </DocsShell>
  );
}
