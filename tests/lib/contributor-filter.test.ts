import { describe, expect, jest, test } from '@jest/globals';
import type { fetchPRInfo as FetchPRInfo } from '@/lib/github.js';
import { resolveNewContributorsFilter } from '@/lib/contributor-filter.js';
import type { ReleaseSection } from '@/types/release.js';

const baseSections: ReleaseSection[] = [
  {
    heading: 'New Contributors',
    body: [
      '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
      '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
    ].join('\n'),
  },
];

describe('resolveNewContributorsFilter', () => {
  test('reuses cached pullRequestsBySha metadata without calling fetchPRInfo', async () => {
    const fetchPRInfoFn = jest.fn<FetchPRInfo>();

    const result = await resolveNewContributorsFilter({
      sections: baseSections,
      pullRequestsBySha: {
        sha604: [{ number: 604, author: 'Riyanshverma', authorType: 'User' }],
        sha668: [{ number: 668, author: 'dependabot[bot]', authorType: 'Bot' }],
      },
      owner: 'necoz-oss',
      repo: 'is-kit',
      githubApiBase: 'https://api.github.com',
      fetchPRInfoFn,
    });

    expect(fetchPRInfoFn).not.toHaveBeenCalled();
    expect(result.excludedCount).toBe(1);
    expect(result.retainedMissingMetadataCount).toBe(0);
    expect(result.sections?.[0].body).toBe(
      '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
    );
    expect(result.diagnostics).toEqual([
      'Excluded 1 bot account from New Contributors',
    ]);
  });

  test('falls back conservatively when fetchPRInfo fails or omits user.type', async () => {
    const fetchPRInfoFn = jest.fn<FetchPRInfo>(async (_owner, _repo, pr) => {
      if (pr === 604) {
        return { status: 'rate-limited', message: 'rate limited' };
      }
      return {
        status: 'success',
        data: { author: 'dependabot[bot]' },
      };
    });

    const result = await resolveNewContributorsFilter({
      sections: baseSections,
      owner: 'necoz-oss',
      repo: 'is-kit',
      githubApiBase: 'https://api.github.com',
      fetchPRInfoFn,
    });

    expect(fetchPRInfoFn).toHaveBeenCalledTimes(2);
    expect(result.excludedCount).toBe(0);
    expect(result.retainedMissingMetadataCount).toBe(2);
    expect(result.sections).toEqual(baseSections);
    expect(result.diagnostics).toEqual([
      'Retained 2 New Contributors entries due to unavailable account metadata',
    ]);
  });
});
