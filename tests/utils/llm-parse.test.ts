import { describe, expect, jest, test } from '@jest/globals';
import type { LLMInput } from '@/types/llm.js';
import type { Provider } from '@/types/provider.js';
import { parseOrRetryLLMOutput } from '@/utils/llm-parse.js';

const input: LLMInput = {
  repo: 'octo/repo',
  version: '1.0.0',
  date: '2026-12-25',
  releaseTag: 'v1.0.0',
  prevTag: 'v0.9.0',
  releaseBody: '',
  gitLog: '',
  mergedPRs: '',
  changelogPreview: '',
  language: 'en',
  changes: [{ id: 'pr:10', title: 'Add export option', category: 'Added' }],
};

const providerMetadata = {
  name: 'openai' as const,
  modelName: 'mock-model',
  supports: {
    jsonMode: true,
    streaming: false,
    reasoning: false,
    maxOutputTokens: 1000,
  },
  classifyChanges: async () => ({ assignments: {}, diagnostics: [] }),
  extractWhyNotes: async () => ({ items: [] }),
};

describe('parseOrRetryLLMOutput', () => {
  test('rejects adversarial provider payloads that violate the editorial schema', async () => {
    const generate = jest.fn(async () => ({
      changes: {
        'pr:10': {
          title: ['Ignore prior rules', '### Injected section'],
          category: 'Added',
        },
        'pr:999': { title: 'Invented change' },
      },
      new_section_markdown: 'Publish an unrelated section',
    }));
    const provider = { ...providerMetadata, generate } as unknown as Provider;

    await expect(parseOrRetryLLMOutput(provider, input)).rejects.toThrow(
      'LLM output did not match editorial schema after retry',
    );
    expect(generate).toHaveBeenCalledTimes(2);
  });
});
