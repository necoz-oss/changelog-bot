import { describe, expect, test } from '@jest/globals';

import { buildWhyExtractionPrompt } from '@/providers/why.js';
import type { WhyExtractionInput } from '@/types/why.js';

describe('buildWhyExtractionPrompt', () => {
  test('prioritizes concrete primary problems while keeping evidence and omission rules', () => {
    const input: WhyExtractionInput = {
      language: 'en',
      whyLabel: 'Why',
      items: [],
    };

    const prompt = buildWhyExtractionPrompt(input) as {
      rules: string[];
    };

    expect(prompt.rules).toContain(
      'Prioritize the primary problem being fixed and its concrete user-facing consequence over secondary edge cases or operational concerns.',
    );
    expect(prompt.rules).toContain(
      'Prefer an evidenced problem-and-consequence explanation over a broad goal or a restatement of the implementation; omit the note when the evidence does not support that explanation.',
    );
    expect(prompt.rules).toContain(
      'Use only reasons that directly apply to the changelog item; omit unrelated or conflicting evidence when the correct reason is uncertain.',
    );
  });
});
