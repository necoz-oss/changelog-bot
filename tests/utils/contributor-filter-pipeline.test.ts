import { describe, expect, jest, test } from '@jest/globals';
import type { fetchPRInfo as FetchPRInfo } from '@/lib/github.js';
import type { BuildChangelogLlmOutputParams } from '@/types/changelog-output.js';
import type { LLMInput } from '@/types/llm.js';
import type { Provider } from '@/types/provider.js';

const fetchPRInfo = jest.fn<FetchPRInfo>();
await jest.unstable_mockModule('@/lib/github.js', () => ({ fetchPRInfo }));

const { buildChangelogLlmOutput } = await import('@/utils/llm-output.js');

function makeProvider(capturedInputs: LLMInput[] = []): Provider {
  return {
    name: 'openai',
    modelName: 'mock-model',
    supports: {
      jsonMode: true,
      streaming: false,
      reasoning: false,
      maxOutputTokens: 1000,
    },
    generate: jest.fn(async (input: LLMInput) => {
      capturedInputs.push(input);
      return { changes: {} };
    }),
    classifyChanges: jest.fn(async (changes) => ({
      assignments: Object.fromEntries(changes.map(({ id }) => [id, 'Chore'])),
      diagnostics: [],
    })),
    extractWhyNotes: jest.fn(async () => ({ items: [], diagnostics: [] })),
  };
}

const releaseBody = [
  "## What's Changed",
  '- bump actions/checkout from 6 to 7 by @dependabot[bot] in https://github.com/necoz-oss/is-kit/pull/668',
  '- docs: clarify guard behavior by @Riyanshverma in https://github.com/necoz-oss/is-kit/pull/604',
  '',
  '## New Contributors',
  '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
  '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
  '',
  '**Full Changelog**: https://github.com/necoz-oss/is-kit/compare/v1.18.1...v1.18.2',
].join('\n');

function buildParams(
  overrides: Partial<BuildChangelogLlmOutputParams> = {},
): BuildChangelogLlmOutputParams {
  return {
    owner: 'necoz-oss',
    repo: 'is-kit',
    version: '1.18.2',
    date: '2026-12-27',
    releaseRef: 'v1.18.2',
    prevRef: 'v1.18.1',
    releaseBody,
    language: 'en',
    existingChangelog: '',
    commitList: [],
    prs: '',
    prMapBySha: {},
    titleToPr: {},
    pullRequestsBySha: {},
    changedFilesBySha: {},
    provider: makeProvider(),
    providerConfig: { apiKey: 'test', model: 'mock-model' },
    hasProviderKey: true,
    token: undefined,
    githubApiBase: 'https://api.github.com',
    noAi: true,
    requireProvider: false,
    failOnLlmError: false,
    ...overrides,
  };
}

describe('excludeBotContributors pipeline integration', () => {
  test('preserves New Contributors untouched when disabled (default)', async () => {
    fetchPRInfo.mockClear();

    const result = await buildChangelogLlmOutput(buildParams());

    expect(fetchPRInfo).not.toHaveBeenCalled();
    expect(result.llm.new_section_markdown).toContain(
      '* @dependabot[bot] made their first contribution in https://github.com/necoz-oss/is-kit/pull/668',
    );
    expect(result.llm.new_section_markdown).toContain(
      'bump actions/checkout from 6 to 7',
    );
  });

  test('removes confirmed bot from New Contributors while keeping dependency entry and human contributor', async () => {
    fetchPRInfo.mockImplementation(async (_owner, _repo, pr) => {
      if (pr === 668) {
        return {
          status: 'success',
          data: { author: 'dependabot[bot]', authorType: 'Bot' },
        };
      }
      return {
        status: 'success',
        data: { author: 'Riyanshverma', authorType: 'User' },
      };
    });

    const result = await buildChangelogLlmOutput(
      buildParams({ excludeBotContributors: true }),
    );

    expect(result.llm.new_section_markdown).toContain(
      'bump actions/checkout from 6 to 7',
    );
    expect(result.llm.new_section_markdown).toContain(
      '* @Riyanshverma made their first contribution in https://github.com/necoz-oss/is-kit/pull/604',
    );
    expect(result.llm.new_section_markdown).not.toContain(
      '* @dependabot[bot] made their first contribution',
    );
  });

  test('applies the same filter in the model generation path and strips the bot line from prompt releaseBody', async () => {
    const capturedInputs: LLMInput[] = [];
    const provider = makeProvider(capturedInputs);
    fetchPRInfo.mockImplementation(async (_owner, _repo, pr) => {
      if (pr === 668) {
        return {
          status: 'success',
          data: { author: 'dependabot[bot]', authorType: 'Bot' },
        };
      }
      return {
        status: 'success',
        data: { author: 'Riyanshverma', authorType: 'User' },
      };
    });

    const result = await buildChangelogLlmOutput(
      buildParams({
        noAi: false,
        customInstructions: 'Keep tone concise.',
        provider,
        excludeBotContributors: true,
      }),
    );

    expect(capturedInputs).toHaveLength(1);
    expect(capturedInputs[0].releaseBody).not.toContain(
      '* @dependabot[bot] made their first contribution',
    );
    expect(result.llm.new_section_markdown).not.toContain(
      '* @dependabot[bot] made their first contribution',
    );
    expect(result.llm.new_section_markdown).toContain(
      '* @Riyanshverma made their first contribution',
    );
  });
});
