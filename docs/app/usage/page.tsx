import type { Metadata } from 'next';
import Link from 'next/link';
import { CodeBlock } from '@/components/code/code-block';
import { CopyButton } from '@/components/code/copy-button';
import { DocsShell } from '@/components/docs-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CLI_VERSION } from '@/lib/versions';

export const metadata: Metadata = {
  title: 'Usage | changelog-bot docs',
  description:
    'Preview, generate, and verify changelog updates with changelog-bot.',
};

const previewCommand = [
  `pnpm dlx @nyaomaru/changelog-bot@${CLI_VERSION} \\`,
  '  --release-tag HEAD \\',
  '  --release-name Unreleased \\',
  '  --dry-run',
].join('\n');

const destinationCommands = [
  {
    title: 'Pull Request',
    description:
      'Create a reviewable changelog PR. This is the default output.',
    code: [
      `pnpm dlx @nyaomaru/changelog-bot@${CLI_VERSION} \\`,
      '  --release-tag HEAD \\',
      '  --release-name Unreleased',
    ].join('\n'),
  },
  {
    title: 'File',
    description: 'Write the generated entry directly to CHANGELOG.md.',
    code: [
      `pnpm dlx @nyaomaru/changelog-bot@${CLI_VERSION} \\`,
      '  --release-tag HEAD \\',
      '  --release-name Unreleased \\',
      '  --output file',
    ].join('\n'),
  },
  {
    title: 'Stdout',
    description:
      'Print only the new release section for another tool to consume.',
    code: [
      `pnpm dlx @nyaomaru/changelog-bot@${CLI_VERSION} \\`,
      '  --release-tag HEAD \\',
      '  --release-name Unreleased \\',
      '  --output stdout',
    ].join('\n'),
  },
];

const checkCommand = [
  `pnpm dlx @nyaomaru/changelog-bot@${CLI_VERSION} \\`,
  '  --release-tag HEAD \\',
  '  --release-name Unreleased \\',
  '  --check',
].join('\n');

const regenerationPreviewCommand = [
  `pnpm dlx @nyaomaru/changelog-bot@${CLI_VERSION} \\`,
  '  --release-tag HEAD \\',
  '  --release-name 1.2.0 \\',
  '  --changelog-path CHANGELOG.md \\',
  '  --output stdout',
].join('\n');

type CommandSampleProps = {
  title: string;
  description?: string;
  code: string;
};

function CommandSample({ title, description, code }: CommandSampleProps) {
  return (
    <Card className='usage-command-card overflow-hidden'>
      <CardHeader className='usage-command-header'>
        <div className='usage-command-heading'>
          <CardTitle className='usage-command-title'>{title}</CardTitle>
          {description && <p>{description}</p>}
        </div>
      </CardHeader>
      <CardContent className='usage-command-content'>
        <div className='code-tabs-frame usage-code-frame flex w-full overflow-hidden border-t text-sm'>
          <CodeBlock
            code={code}
            language='bash'
            className='usage-code-block min-w-0 flex-1 border-0 rounded-none'
          />
          <div className='code-tabs-actions flex w-16 shrink-0 items-start justify-end p-2'>
            <CopyButton text={code} aria-label={`Copy ${title} command`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const releaseWorkflow = [
  'GitHub Release',
  'changelog-bot',
  'CHANGELOG.md Pull Request',
  'Review & Merge',
];

export default function UsagePage() {
  return (
    <DocsShell currentPage='usage'>
      <header className='usage-page-header'>
        <h2>Usage</h2>
        <p className='section-description'>
          Use changelog-bot throughout your release workflow, from preview to
          review.
        </p>
      </header>

      <section
        className='usage-section'
        aria-labelledby='release-workflow-title'
      >
        <div className='section-heading'>
          <h2 id='release-workflow-title'>Typical release workflow</h2>
        </div>
        <p className='section-description'>
          A published release starts changelog generation. The result comes back
          as a pull request, so your team reviews and merges the changelog.
        </p>
        <ol
          className='intro-workflow usage-workflow'
          aria-label='Typical release workflow'
        >
          {releaseWorkflow.map((step, index) => (
            <li
              className={`intro-workflow-card${index === 1 ? ' intro-workflow-bot' : ''}`}
              key={step}
            >
              {step}
            </li>
          ))}
        </ol>
        <p className='usage-note'>
          You keep control of every generated change through pull request
          review.
        </p>
      </section>

      <section className='usage-section' aria-labelledby='preview-title'>
        <div className='section-heading'>
          <h2 id='preview-title'>Preview changes</h2>
        </div>
        <p className='section-description'>
          Run a local preview to inspect the proposed full changelog.{' '}
          <code>--dry-run</code> does not modify files or create a pull request.
        </p>
        <CommandSample title='Local preview' code={previewCommand} />
      </section>

      <section className='usage-section' aria-labelledby='destination-title'>
        <div className='section-heading'>
          <h2 id='destination-title'>Choose an output destination</h2>
        </div>
        <p className='section-description'>
          Choose where the generated release entry should go. Pull Request is
          the default.
        </p>
        <div className='usage-destination-grid'>
          {destinationCommands.map((destination) => (
            <CommandSample
              code={destination.code}
              description={destination.description}
              key={destination.title}
              title={destination.title}
            />
          ))}
        </div>
        <p className='usage-note'>
          Pull Request needs GitHub write access. File updates the changelog in
          your working tree. Stdout writes only the new release section to
          standard output; informational logs go to standard error.
        </p>
      </section>

      <section className='usage-section' aria-labelledby='regeneration-title'>
        <div className='section-heading'>
          <h2 id='regeneration-title'>Regenerating and manual edits</h2>
        </div>
        <p className='section-description'>
          If the changelog this run reads already has a section for the target
          version, changelog-bot compares it with the new section. Generated
          compare links, Full Changelog lines, line endings, and blank lines
          around the section are ignored. Entries, wording, order, internal
          blank lines, and trailing spaces must match. When the content differs,
          the run fails with a regeneration conflict (exit code 65) and leaves
          the changelog unchanged. Differing content is not merged
          automatically, so manual edits and entries moved from{' '}
          <code>[Unreleased]</code> are not overwritten. Update or remove the
          existing section first to regenerate it. Duplicate sections for the
          same version also conflict.
        </p>
        <p className='usage-note'>
          To preview the newly generated release section without modifying{' '}
          <code>CHANGELOG.md</code>, use <code>--output stdout</code>. It prints
          only the release section, sends logs to standard error, and does not
          write the file, push a branch, or open a PR. It still prints the
          section when the existing release would cause a conflict. To preview
          the full updated file instead, use <code>--dry-run</code>; a conflict
          is reported then too.
        </p>
        <CommandSample
          title='Preview without editing'
          code={regenerationPreviewCommand}
        />
        <p className='usage-note'>
          The conflict check only reads the changelog file this run sees,
          normally the base branch checkout in a GitHub Actions release
          workflow. It does not inspect or merge manual edits on an existing
          open changelog PR branch. Rerunning the same version uses branch{' '}
          <code>chore/changelog-v&lt;version&gt;</code> and a normal, non-force
          push. If that branch already exists with manual edits, branch creation
          or the push fails, and the open PR is left unchanged. Edit the
          existing PR directly, or close it before rerunning.
        </p>
      </section>

      <section className='usage-section' aria-labelledby='verify-title'>
        <div className='section-heading'>
          <h2 id='verify-title'>Verify your changelog</h2>
        </div>
        <p className='section-description'>
          Use <code>--check</code> in CI to compare the committed changelog with
          the generated result. It writes no files, creates no PR, and exits
          non-zero when the changelog is missing or out of date.
        </p>
        <CommandSample title='CI check' code={checkCommand} />
        <p className='usage-note'>
          Run <code>--check</code> with the same configuration and generation
          options used to update the changelog.
        </p>
        <ul className='usage-list'>
          <li>
            <code>--output</code> selects a destination:{' '}
            <code>pull-request</code>, <code>file</code>, or <code>stdout</code>
            .
          </li>
          <li>
            <code>--dry-run</code> and <code>--check</code> are execution modes;
            neither is an output destination.
          </li>
          <li>
            <code>--dry-run</code> (including <code>--dry-run-json-report</code>
            ) requires the default Pull Request destination; it cannot be
            combined with <code>--output file</code> or{' '}
            <code>--output stdout</code>.
          </li>
          <li>
            <code>--check</code> cannot be combined with either dry-run mode or
            a non-default output destination. It never creates a PR.
          </li>
        </ul>
      </section>

      <section
        className='usage-section usage-maintenance'
        aria-labelledby='maintenance-title'
      >
        <div className='section-heading'>
          <h2 id='maintenance-title'>Automatic maintenance</h2>
        </div>
        <p className='section-description'>
          Once connected to your release workflow, changelog-bot prepares a
          CHANGELOG.md update for each release, cutting repetitive manual
          editing while leaving the final review to your team.
        </p>
        <p className='usage-note'>
          <Link href='/setup'>Set up changelog-bot for your repository →</Link>
        </p>
      </section>
    </DocsShell>
  );
}
