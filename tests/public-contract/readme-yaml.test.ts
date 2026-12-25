import { describe, expect, test } from '@jest/globals';
import {
  ACTION_PATH,
  CONFIGURATION_PATH,
  PUBLIC_CONTRACT_PATH,
  WORKFLOW_PATH,
  WORKFLOW_V1_PATH,
  readRepoFile,
  uniqueSorted,
} from '../fixtures/public-contract/contract-data.js';
import {
  cliFlagToYargsOption,
  collectActionEnvProblems,
  collectActionInputProblems,
  collectDeclarationProblems,
  collectReadmeProblems,
  collectWorkflowForwardingProblems,
  collectWorkflowInputProblems,
  collectWorkflowSecretProblems,
  extractActionInputs,
  extractConfigSchemaKeys,
  extractPublicContractRows,
  extractWorkflowInputs,
  extractYargsOptions,
} from '../fixtures/public-contract/readme-yaml.js';

describe('CLI reference contract parity', () => {
  const contractRows = extractPublicContractRows(
    readRepoFile(PUBLIC_CONTRACT_PATH),
  );

  test('CLI reference public contract table covers CLI flags parsed by yargs', () => {
    // Given
    const cliArgsSource = readRepoFile('src/lib/cli-args.ts');

    // When
    const documentedCliOptions = uniqueSorted(
      contractRows.flatMap((row) => row.cliFlags.map(cliFlagToYargsOption)),
    );
    const yargsOptions = extractYargsOptions(cliArgsSource);

    // Then
    expect(documentedCliOptions).toEqual(yargsOptions);
  });

  test('CLI reference public contract table covers config file keys', () => {
    // Given
    const configSchemaSource = readRepoFile('src/schema/config-file.ts');

    // When
    const documentedConfigKeys = uniqueSorted(
      contractRows
        .map((row) => row.configKey)
        .filter((configKey): configKey is string => Boolean(configKey)),
    );
    const schemaKeys = extractConfigSchemaKeys(configSchemaSource);

    // Then
    expect(documentedConfigKeys).toEqual(schemaKeys);
  });

  test('CLI reference public contract table covers action inputs', () => {
    // Given
    const actionYaml = readRepoFile(ACTION_PATH);

    // When
    const documentedActionInputs = uniqueSorted(
      contractRows
        .map((row) => row.actionInput)
        .filter((actionInput): actionInput is string => Boolean(actionInput)),
    );
    const actionInputs = extractActionInputs(actionYaml);

    // Then
    expect(documentedActionInputs).toEqual(actionInputs);
  });

  test('CLI reference public contract table covers reusable workflow inputs', () => {
    // Given
    const workflowYaml = readRepoFile(WORKFLOW_PATH);

    // When
    const documentedWorkflowInputs = uniqueSorted(
      contractRows
        .map((row) => row.workflowInput)
        .filter((workflowInput): workflowInput is string =>
          Boolean(workflowInput),
        ),
    );
    const workflowInputs = extractWorkflowInputs(workflowYaml);

    // Then
    expect(documentedWorkflowInputs).toEqual(workflowInputs);
  });

  test('action and reusable workflow expose the same public inputs', () => {
    // Given
    const actionYaml = readRepoFile(ACTION_PATH);
    const workflowYaml = readRepoFile(WORKFLOW_PATH);

    // When
    const actionInputs = extractActionInputs(actionYaml);
    const workflowInputs = extractWorkflowInputs(workflowYaml);
    const workflowInputsAsActionNames = workflowInputs.map((workflowInput) =>
      workflowInput.replaceAll('_', '-'),
    );

    // Then
    expect(uniqueSorted(workflowInputsAsActionNames)).toEqual(actionInputs);
  });

  test('CLI reference contract table matches the contract row by row', () => {
    expect(collectReadmeProblems(readRepoFile(PUBLIC_CONTRACT_PATH))).toEqual(
      [],
    );
  });
});

describe('documented public surfaces', () => {
  test('exposes release notes as a documented action output', () => {
    // Given
    const actionPath = 'action.yml';
    const referencePath = PUBLIC_CONTRACT_PATH;

    // When
    const actionYaml = readRepoFile(actionPath);
    const referenceText = readRepoFile(referencePath);

    // Then
    expect(actionYaml).toContain('\noutputs:\n  release-notes:\n');
    expect(actionYaml).toContain(
      'value: ${{ steps.changelog-bot.outputs.release-notes }}',
    );
    expect(actionYaml).toContain('id: changelog-bot');
    expect(actionYaml).toContain('>> "${GITHUB_OUTPUT}"');
    expect(referenceText).toContain('| `release-notes` |');
  });

  test('forwards the changelog drift check through CI wrappers', () => {
    // Given
    const actionPath = 'action.yml';
    const workflowPath = '.github/workflows/changelog.yaml';

    // When
    const actionYaml = readRepoFile(actionPath);
    const workflowYaml = readRepoFile(workflowPath);

    // Then
    expect(actionYaml).toContain('INPUT_CHECK: ${{ inputs.check }}');
    expect(actionYaml).toContain(
      'if [ "${INPUT_CHECK:-}" = "true" ]; then\n          CMD+=(--check)',
    );
    expect(actionYaml).toContain(
      'elif [ "${INPUT_CHECK:-}" = "false" ]; then\n          CMD+=(--no-check)',
    );
    expect(workflowYaml).toContain('check: ${{ inputs.check }}');
  });

  test('forwards the comparison link settings from the reusable workflow', () => {
    const workflow = readRepoFile('.github/workflows/changelog.yaml');
    expect(workflow).toContain(
      'heading-link-style: ${{ inputs.heading_link_style }}',
    );
    expect(workflow).toContain('full-changelog: ${{ inputs.full_changelog }}');
  });

  test('documents every accepted environment variable', () => {
    // Given
    const schema = readRepoFile('src/schema/env.ts');
    const reference = readRepoFile(CONFIGURATION_PATH);

    // When
    const names = [...schema.matchAll(/^ {2}([A-Z][A-Z_]+):/gm)].map(
      (match) => match[1],
    );
    // Then
    expect(names.length).toBeGreaterThan(0);
    for (const name of names) expect(reference).toContain(`\`${name}\``);
  });

  test('forwards the WHY engine and TypeSafe credential through CI wrappers', () => {
    // Given
    const actionPath = 'action.yml';
    const workflowPath = '.github/workflows/changelog.yaml';

    // When
    const actionYaml = readRepoFile(actionPath);
    const workflowYaml = readRepoFile(workflowPath);

    // Then
    expect(actionYaml).toContain(
      "INPUT_WHY_ENGINE: ${{ inputs['why-engine'] }}",
    );
    expect(actionYaml).toContain('CMD+=(--why-engine "${INPUT_WHY_ENGINE}")');
    expect(workflowYaml).toContain('why-engine: ${{ inputs.why_engine }}');
    expect(workflowYaml).toContain(
      'TYPESAFE_API_KEY:\n        required: false',
    );
    expect(workflowYaml).toContain(
      'TYPESAFE_API_KEY: ${{ secrets.TYPESAFE_API_KEY }}',
    );
  });
});

describe('workflow and action declarations', () => {
  test('reusable workflow forwards each input to its own action input', () => {
    for (const workflowPath of [
      WORKFLOW_PATH,
      '.github/workflows/changelog-v1.yaml',
    ]) {
      expect(
        collectWorkflowForwardingProblems(readRepoFile(workflowPath)),
      ).toEqual([]);
    }
  });

  test('reusable workflow inputs are optional strings with only the documented defaults', () => {
    for (const workflowPath of [
      WORKFLOW_PATH,
      '.github/workflows/changelog-v1.yaml',
    ]) {
      expect(collectWorkflowInputProblems(readRepoFile(workflowPath))).toEqual(
        [],
      );
    }
  });

  test.each([WORKFLOW_PATH, WORKFLOW_V1_PATH])(
    '%s declares each contract secret and forwards it to its own variable',
    (workflowPath) => {
      expect(
        collectWorkflowSecretProblems(readRepoFile(workflowPath), workflowPath),
      ).toEqual([]);
    },
  );

  test('a declaration the contract marks required has to say so', () => {
    const declarations = new Map([
      ['TOKEN', new Map([['description', 'Access token']])],
    ]);
    expect(
      collectDeclarationProblems('secrets', declarations, [
        ['TOKEN', undefined, true],
      ]),
    ).toEqual(['secrets: TOKEN: required is false, expected true']);
  });

  test('versioned reusable workflows call only their matching Action major', () => {
    const v0Workflow = readRepoFile('.github/workflows/changelog.yaml');
    const v1Workflow = readRepoFile('.github/workflows/changelog-v1.yaml');
    expect(v0Workflow).toContain('uses: necoz-oss/changelog-bot@v0');
    expect(v1Workflow).toContain('uses: necoz-oss/changelog-bot@v1');
    expect(v0Workflow).not.toContain('uses: necoz-oss/changelog-bot@v1');
    expect(v1Workflow).not.toContain('uses: necoz-oss/changelog-bot@v0');
    expect(v0Workflow).not.toMatch(/uses:\s*[^\n]*\$\{\{/);
    expect(v1Workflow).not.toMatch(/uses:\s*[^\n]*\$\{\{/);
  });

  test('action inputs are optional with only the documented defaults', () => {
    expect(collectActionInputProblems(readRepoFile(ACTION_PATH))).toEqual([]);
  });

  test('action step reads each input into its own INPUT_ variable', () => {
    expect(collectActionEnvProblems(readRepoFile(ACTION_PATH))).toEqual([]);
  });
});
