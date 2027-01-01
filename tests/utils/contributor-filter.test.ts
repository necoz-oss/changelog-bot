import { describe, expect, test } from '@jest/globals';
import type { ReleaseSection } from '@/types/release.js';
import {
  collectNewContributorPrNumbers,
  filterNewContributorsSections,
  isNewContributorsHeading,
  parseNewContributorLine,
  removeExcludedNewContributorLines,
  type ContributorPrMetadata,
} from '@/utils/contributor-filter.js';

const IS_KIT_REPO = { owner: 'necoz-oss', repo: 'is-kit' };

describe('contributor-filter utilities', () => {
  test.each([
    ['New Contributors', true],
    ['  new   contributors  ', true],
    ['NEW CONTRIBUTORS', true],
    ['Welcome, New Contributors!', false],
    ['Thank You, Contributors!', false],
    ["What's Changed", false],
  ])('isNewContributorsHeading(%j) -> %s', (heading, expected) => {
    expect(isNewContributorsHeading(heading)).toBe(expected);
  });

  test('parses GitHub-generated acknowledgement lines scoped to the current repository', () => {
    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
        IS_KIT_REPO,
      ),
    ).toEqual({ handle: 'dependabot[bot]', prNumber: 668 });

    expect(
      parseNewContributorLine(
        '- @alice made their first contribution in #123',
        IS_KIT_REPO,
      ),
    ).toEqual({ handle: 'alice', prNumber: 123 });

    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://github.com/other-org/is-kit/pull/668',
        IS_KIT_REPO,
      ),
    ).toBeUndefined();

    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://evil.example.com/necoz-oss/is-kit/pull/668',
        IS_KIT_REPO,
      ),
    ).toBeUndefined();

    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://ghe.example.com/necoz-oss/is-kit/pull/668',
        { ...IS_KIT_REPO, apiBase: 'https://ghe.example.com/api/v3' },
      ),
    ).toEqual({ handle: 'dependabot[bot]', prNumber: 668 });

    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://acme.ghe.com/necoz-oss/is-kit/pull/668',
        { ...IS_KIT_REPO, apiBase: 'https://api.acme.ghe.com' },
      ),
    ).toEqual({ handle: 'dependabot[bot]', prNumber: 668 });

    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://api.acme.ghe.com/necoz-oss/is-kit/pull/668',
        { ...IS_KIT_REPO, apiBase: 'https://api.acme.ghe.com' },
      ),
    ).toBeUndefined();

    expect(
      parseNewContributorLine(
        '* @dependabot[bot] made their first contribution in https://ssh.github.com/necoz-oss/is-kit/pull/668',
        { ...IS_KIT_REPO, apiBase: 'https://api.github.com' },
      ),
    ).toBeUndefined();
  });

  test('excludes confirmed bot entries using GHE.com web host derived from api.* API base', () => {
    const sections: ReleaseSection[] = [
      {
        heading: 'New Contributors',
        body: [
          '* @alice made their first contribution in https://acme.ghe.com/necoz-oss/is-kit/pull/10',
          '* @dependabot[bot] made their first contribution in https://acme.ghe.com/necoz-oss/is-kit/pull/11',
        ].join('\n'),
      },
    ];
    const metadataByPr = new Map<number, ContributorPrMetadata>([
      [10, { author: 'alice', authorType: 'User' }],
      [11, { author: 'dependabot[bot]', authorType: 'Bot' }],
    ]);

    const result = filterNewContributorsSections(
      sections,
      { ...IS_KIT_REPO, apiBase: 'https://api.acme.ghe.com' },
      metadataByPr,
    );

    expect(result.excludedCount).toBe(1);
    expect(result.sections).toEqual([
      {
        heading: 'New Contributors',
        body: '* @alice made their first contribution in https://acme.ghe.com/necoz-oss/is-kit/pull/10',
      },
    ]);
  });

  test('collects unique PR numbers only outside fenced code blocks in New Contributors sections', () => {
    const sections: ReleaseSection[] = [
      {
        heading: 'Thank You, Contributors!',
        body: '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/999',
      },
      {
        heading: 'New Contributors',
        body: [
          '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
          '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
          '```md',
          '* @fake made their first contribution in https://github.com/necoz-oss/is-kit/pull/111',
          '```',
          '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
        ].join('\n'),
      },
    ];

    expect(collectNewContributorPrNumbers(sections, IS_KIT_REPO)).toEqual([
      604, 668,
    ]);
  });

  test('excludes only confirmed bot entries from is-kit#675 fixture while preserving humans and prose', () => {
    const sections: ReleaseSection[] = [
      {
        heading: 'Thank You, Contributors!',
        body: 'Special thanks to @dependabot[bot] and @Riyanshverma!',
      },
      {
        heading: 'New Contributors',
        body: [
          '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
          '* @sreevatsa33 made their first contribution in https://github.com/necoz-oss/is-kit/pull/667',
          '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
        ].join('\n'),
        placement: 'after',
      },
    ];
    const metadataByPr = new Map<number, ContributorPrMetadata>([
      [604, { author: 'Riyanshverma', authorType: 'User' }],
      [667, { author: 'sreevatsa33', authorType: 'User' }],
      [668, { author: 'dependabot[bot]', authorType: 'Bot' }],
    ]);

    const result = filterNewContributorsSections(
      sections,
      IS_KIT_REPO,
      metadataByPr,
    );

    expect(result.excludedCount).toBe(1);
    expect(result.retainedMissingMetadataCount).toBe(0);
    expect(result.sections).toEqual([
      sections[0],
      {
        heading: 'New Contributors',
        body: [
          '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
          '* @sreevatsa33 made their first contribution in https://github.com/necoz-oss/is-kit/pull/667',
        ].join('\n'),
        placement: 'after',
      },
    ]);
  });

  test('keeps entries conservatively when metadata is missing, mismatched, or typed as User', () => {
    const sections: ReleaseSection[] = [
      {
        heading: 'New Contributors',
        body: [
          '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
          '* @release-bot made their first contribution in https://github.com/necoz-oss/is-kit/pull/669',
          '* @otheruser made their first contribution in https://github.com/necoz-oss/is-kit/pull/670',
        ].join('\n'),
      },
    ];
    const metadataByPr = new Map<number, ContributorPrMetadata>([
      [669, { author: 'release-bot', authorType: 'User' }],
      [670, { author: 'dependabot[bot]', authorType: 'Bot' }],
    ]);

    const result = filterNewContributorsSections(
      sections,
      IS_KIT_REPO,
      metadataByPr,
    );

    expect(result.excludedCount).toBe(0);
    expect(result.retainedMissingMetadataCount).toBe(1);
    expect(result.sections).toEqual(sections);
  });

  test('drops New Contributors section when every entry inside it is excluded', () => {
    const sections: ReleaseSection[] = [
      {
        heading: 'New Contributors',
        body: '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
      },
    ];
    const metadataByPr = new Map<number, ContributorPrMetadata>([
      [668, { author: 'dependabot[bot]', authorType: 'Bot' }],
    ]);

    const result = filterNewContributorsSections(
      sections,
      IS_KIT_REPO,
      metadataByPr,
    );

    expect(result.excludedCount).toBe(1);
    expect(result.sections).toBeUndefined();
  });

  test('keeps New Contributors heading when prose or unrecognized entries remain after filtering', () => {
    const sections: ReleaseSection[] = [
      {
        heading: 'New Contributors',
        body: [
          'Thank you to everyone who joined this release!',
          '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
          '* @someone helped review docs and triage issues',
        ].join('\n'),
        placement: 'after',
      },
    ];
    const metadataByPr = new Map<number, ContributorPrMetadata>([
      [668, { author: 'dependabot[bot]', authorType: 'Bot' }],
    ]);

    const result = filterNewContributorsSections(
      sections,
      IS_KIT_REPO,
      metadataByPr,
    );

    expect(result.excludedCount).toBe(1);
    expect(result.retainedMissingMetadataCount).toBe(0);
    expect(result.sections).toEqual([
      {
        heading: 'New Contributors',
        body: [
          'Thank you to everyone who joined this release!',
          '* @someone helped review docs and triage issues',
        ].join('\n'),
        placement: 'after',
      },
    ]);
  });

  test('removes confirmed bot lines from raw release notes without altering surrounding text', () => {
    const body = [
      "## What's Changed",
      '- bump actions/checkout by @dependabot[bot] in https://github.com/necoz-oss/is-kit/pull/668',
      '',
      '## New Contributors',
      '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
      '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
      '',
      '**Full Changelog**: https://github.com/necoz-oss/is-kit/compare/v1.18.1...v1.18.2',
    ].join('\n');
    const metadataByPr = new Map<number, ContributorPrMetadata>([
      [604, { author: 'Riyanshverma', authorType: 'User' }],
      [668, { author: 'dependabot[bot]', authorType: 'Bot' }],
    ]);

    const filtered = removeExcludedNewContributorLines(
      body,
      IS_KIT_REPO,
      metadataByPr,
    );

    expect(filtered).toContain(
      '- bump actions/checkout by @dependabot[bot] in https://github.com/necoz-oss/is-kit/pull/668',
    );
    expect(filtered).toContain('@Riyanshverma made their first contribution');
    expect(filtered).not.toContain(
      '* @dependabot[bot] made their first contribution',
    );
    expect(filtered).toContain('**Full Changelog**:');
  });
});
