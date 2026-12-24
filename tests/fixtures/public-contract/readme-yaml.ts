import { load } from 'js-yaml';
import {
  ACTION_PATH,
  PUBLIC_OPTIONS,
  PUBLIC_CONTRACT_HEADING,
  WORKFLOW_PATH,
  WORKFLOW_SECRETS,
  actionEnvName,
  describeDefault,
  documentedCliFlags,
  extractCodeSpans,
  inputsExpression,
  optionForActionInput,
  referencedInput,
  secretsExpression,
  toErrorMessage,
  uniqueSorted,
  type ContractRow,
} from './contract-data.js';

type YamlMap = Record<string, unknown>;

function isYamlMap(value: unknown): value is YamlMap {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Parse a YAML document and require a top-level mapping. */
export function parseYamlDocument(text: string, label: string): YamlMap {
  let parsed: unknown;
  try {
    parsed = load(text);
  } catch (error) {
    throw new Error(`${label}: invalid YAML: ${toErrorMessage(error)}`, {
      cause: error,
    });
  }
  if (!isYamlMap(parsed)) {
    throw new Error(
      `${label}: unsupported YAML structure; expected a mapping at the document root`,
    );
  }
  return parsed;
}

/** Require a mapping value so malformed structures fail loudly. */
export function expectMapping(value: unknown, path: string): YamlMap {
  if (!isYamlMap(value)) {
    throw new Error(`${path}: unsupported YAML structure; expected a mapping`);
  }
  return value;
}

function expectSequence(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`${path}: unsupported YAML structure; expected a sequence`);
  }
  return value;
}

function scalarToString(value: unknown, path: string): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  if (value === null) return '';
  throw new Error(
    `${path}: unsupported YAML structure; expected a scalar value`,
  );
}

function readMappingEntries(
  block: YamlMap,
  path: string,
): Array<[key: string, value: string]> {
  return Object.entries(block).map(([key, value]) => [
    key,
    scalarToString(value, `${path}.${key}`),
  ]);
}

/** Input declarations (`name:` plus scalar properties) below a YAML path. */
export function readInputDeclarations(
  root: YamlMap,
  keys: readonly string[],
  label: string,
): Map<string, Map<string, string>> {
  let current = root;
  const path: string[] = [];
  for (const key of keys) {
    path.push(key);
    current = expectMapping(current[key], `${label}: ${path.join('.')}`);
  }
  const blockPath = `${label}: ${keys.join('.')}`;
  const declarations = new Map<string, Map<string, string>>();
  for (const [name, declarationValue] of Object.entries(current)) {
    const declarationPath = `${blockPath}.${name}`;
    const declaration = expectMapping(declarationValue, declarationPath);
    const properties = new Map<string, string>();
    for (const [property, value] of Object.entries(declaration)) {
      properties.set(
        property,
        scalarToString(value, `${declarationPath}.${property}`),
      );
    }
    declarations.set(name, properties);
  }
  return declarations;
}

/** Locate the composite action step in action.yml by its `id`. */
export function findActionStep(root: YamlMap, label: string): YamlMap {
  const runs = expectMapping(root.runs, `${label}: runs`);
  const steps = expectSequence(runs.steps, `${label}: runs.steps`).map(
    (step, index) => expectMapping(step, `${label}: runs.steps[${index}]`),
  );
  const actionSteps = steps.filter((step) => step.id === 'changelog-bot');
  if (actionSteps.length !== 1) {
    throw new Error(
      `${label}: expected exactly one action step with id changelog-bot, found ${actionSteps.length}`,
    );
  }
  return actionSteps[0];
}

/** Locate the changelog-bot action step in the reusable workflow. */
export function findWorkflowActionStep(root: YamlMap, label: string): YamlMap {
  const jobs = expectMapping(root.jobs, `${label}: jobs`);
  const runJob = expectMapping(jobs.run, `${label}: jobs.run`);
  const steps = expectSequence(runJob.steps, `${label}: jobs.run.steps`).map(
    (step, index) => expectMapping(step, `${label}: jobs.run.steps[${index}]`),
  );
  const actionSteps = steps.filter(
    (step) =>
      typeof step.uses === 'string' &&
      step.uses.startsWith('necoz-oss/changelog-bot@'),
  );
  if (actionSteps.length !== 1) {
    throw new Error(
      `${label}: expected exactly one action step using necoz-oss/changelog-bot@, found ${actionSteps.length}`,
    );
  }
  return actionSteps[0];
}

export function extractPublicContractRows(readmeText: string): ContractRow[] {
  return readPublicContractCells(readmeText).map((cells) => {
    const [purpose, cliCell, actionCell, workflowCell, configCell] = cells;
    const configCodeSpans = extractCodeSpans(configCell);

    return {
      purpose,
      cliFlags: extractCodeSpans(cliCell).filter((codeSpan) =>
        codeSpan.startsWith('--'),
      ),
      ...(actionCell === 'none'
        ? {}
        : { actionInput: extractCodeSpans(actionCell)[0] }),
      ...(workflowCell === 'none'
        ? {}
        : { workflowInput: extractCodeSpans(workflowCell)[0] }),
      ...(purpose === 'Config file' || configCell.startsWith('Action-only')
        ? {}
        : { configKey: configCodeSpans[0] }),
    };
  });
}

export function cliFlagToYargsOption(cliFlag: string): string {
  const flagName = cliFlag.replace(/^--/, '');
  return flagName.startsWith('no-') ? flagName.slice(3) : flagName;
}

export function extractYargsOptions(cliArgsSource: string): string[] {
  return uniqueSorted(
    [...cliArgsSource.matchAll(/\.option\('([^']+)'/g)].map(
      (optionMatch) => optionMatch[1],
    ),
  );
}

export function extractConfigSchemaKeys(configSchemaSource: string): string[] {
  const objectStart = configSchemaSource.indexOf('.object({');
  const objectEnd = configSchemaSource.indexOf('  })', objectStart);
  if (objectStart === -1 || objectEnd === -1) {
    throw new Error('Could not find config schema object');
  }

  return uniqueSorted(
    [
      ...configSchemaSource
        .slice(objectStart, objectEnd)
        .matchAll(/^ {4}(\w+):/gm),
    ].map((keyMatch) => keyMatch[1]),
  );
}

export function extractActionInputs(actionYaml: string): string[] {
  const root = parseYamlDocument(actionYaml, ACTION_PATH);
  return uniqueSorted([
    ...readInputDeclarations(root, ['inputs'], ACTION_PATH).keys(),
  ]);
}

export function extractWorkflowInputs(workflowYaml: string): string[] {
  const root = parseYamlDocument(workflowYaml, WORKFLOW_PATH);
  return uniqueSorted([
    ...readInputDeclarations(
      root,
      ['on', 'workflow_call', 'inputs'],
      WORKFLOW_PATH,
    ).keys(),
  ]);
}

export function readPublicContractCells(readmeText: string): string[][] {
  const tableStart = readmeText.indexOf(PUBLIC_CONTRACT_HEADING);
  const outputsStart =
    tableStart === -1 ? -1 : readmeText.indexOf('\nOutputs:\n', tableStart);
  if (outputsStart === -1) {
    throw new Error('Could not find the CLI reference public contract table');
  }

  return readmeText
    .slice(tableStart, outputsStart)
    .split('\n')
    .filter((line) => line.startsWith('| ') && !line.includes('---'))
    .slice(1)
    .map((line) =>
      line
        .split('|')
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
}

/** CLI reference contract table against PUBLIC_OPTIONS, row by row. */
export function collectReadmeProblems(readmeText: string): string[] {
  const rows = readPublicContractCells(readmeText);
  const problems: string[] = [];
  if (rows.length !== PUBLIC_OPTIONS.length) {
    problems.push(
      `CLI reference: the table has ${rows.length} rows, the contract has ${PUBLIC_OPTIONS.length}`,
    );
  }
  PUBLIC_OPTIONS.forEach((option, index) => {
    const cells = rows[index];
    if (!cells) return;
    const [purpose, cliCell, actionCell, workflowCell, configCell] = cells;
    const prefix = `CLI reference: ${option.purpose}:`;
    if (purpose !== option.purpose) {
      problems.push(`${prefix} row ${index + 1} is "${purpose}"`);
      return;
    }
    const cliFlags = extractCodeSpans(cliCell);
    const expectedCliFlags = documentedCliFlags(option);
    if (cliCell !== 'none' && cliFlags.length === 0) {
      problems.push(`${prefix} CLI cell "${cliCell}" is neither none nor code`);
    } else if (cliFlags.join(' ') !== expectedCliFlags.join(' ')) {
      problems.push(
        `${prefix} CLI flags ${JSON.stringify(cliFlags)}, expected ${JSON.stringify(expectedCliFlags)}`,
      );
    }
    for (const [label, cell, expected] of [
      ['action input', actionCell, option.actionInput],
      ['workflow input', workflowCell, option.workflowInput],
    ] as const) {
      const documented =
        cell === 'none' ? undefined : extractCodeSpans(cell)[0];
      if (cell !== 'none' && documented === undefined) {
        problems.push(
          `${prefix} ${label} cell "${cell}" is neither none nor code`,
        );
      } else if (documented !== expected) {
        problems.push(
          `${prefix} ${label} ${documented ?? 'none'}, expected ${expected ?? 'none'}`,
        );
      }
    }
    const configKey = configCell.startsWith('`')
      ? extractCodeSpans(configCell)[0]
      : undefined;
    if (configKey !== option.configKey) {
      problems.push(
        `${prefix} config key ${configKey ?? 'none'}, expected ${option.configKey ?? 'none'}`,
      );
    }
    if (option.kind === 'enum') {
      const documentedValues = extractCodeSpans(configCell).slice(1);
      const unknownValues = documentedValues.filter(
        (codeSpan) => !(option.values ?? []).includes(codeSpan),
      );
      if (unknownValues.length > 0) {
        problems.push(
          `${prefix} config cell names ${JSON.stringify(unknownValues)}, which are not ${option.cliFlag} values`,
        );
      }
      // WHY: some rows intentionally list only the default or an experimental
      // value; rows that say "accepts" promise the full accepted set.
      if (/\baccepts\b/i.test(configCell)) {
        const documented = new Set(documentedValues);
        const missingValues = (option.values ?? []).filter(
          (value) => !documented.has(value),
        );
        if (missingValues.length > 0) {
          problems.push(
            `${prefix} config cell does not document accepted value(s) ${JSON.stringify(missingValues)}`,
          );
        }
      }
    }
    if (option.defaultValue !== undefined) {
      const documentedDefault =
        option.defaultValue === ''
          ? 'default empty'
          : `default \`${String(option.defaultValue)}\``;
      if (!configCell.includes(documentedDefault)) {
        problems.push(
          `${prefix} config cell "${configCell}" does not say ${documentedDefault}`,
        );
      }
    }
  });
  return problems;
}

/** The reusable workflow's `with:` block feeds each action input from its own input. */
export function collectWorkflowForwardingProblems(
  workflowYaml: string,
): string[] {
  try {
    const label = WORKFLOW_PATH;
    const root = parseYamlDocument(workflowYaml, label);
    const actionStep = findWorkflowActionStep(root, label);
    const withBlock = expectMapping(
      actionStep.with,
      `${label}: action step with`,
    );
    const forwarded = readMappingEntries(
      withBlock,
      `${label}: action step with`,
    );
    const problems: string[] = [];
    for (const [actionInput, expression] of forwarded) {
      const option = optionForActionInput(actionInput);
      if (!option?.workflowInput) {
        problems.push(
          `reusable workflow with: ${actionInput}: not a contract input`,
        );
        continue;
      }
      if (referencedInput(expression) !== option.workflowInput) {
        problems.push(
          `reusable workflow with: ${actionInput}: forwarded from ${expression}, expected ${inputsExpression(option.workflowInput)}`,
        );
      }
    }
    for (const option of PUBLIC_OPTIONS) {
      if (!option.actionInput || !option.workflowInput) continue;
      const count = forwarded.filter(
        ([actionInput]) => actionInput === option.actionInput,
      ).length;
      if (count !== 1) {
        problems.push(
          `reusable workflow with: ${option.actionInput}: forwarded ${count} times, expected once`,
        );
      }
    }
    return problems;
  } catch (error) {
    return [toErrorMessage(error)];
  }
}

/**
 * Every expected name is declared: optional unless marked required, of `type`
 * when given, with only the contract's defaults.
 */
export function collectDeclarationProblems(
  surface: string,
  declarations: Map<string, Map<string, string>>,
  expected: Array<
    [name: string, defaultValue: string | undefined, required?: boolean]
  >,
  type?: string,
): string[] {
  return expected.flatMap(([name, defaultValue, expectedRequired = false]) => {
    const prefix = `${surface}: ${name}:`;
    const declaration = declarations.get(name);
    if (!declaration) return [`${prefix} not declared`];
    const problems: string[] = [];
    // WHY: GitHub treats an omitted `required` as false.
    const required = declaration.get('required') ?? 'false';
    if (required !== String(expectedRequired)) {
      problems.push(
        `${prefix} required is ${required}, expected ${expectedRequired}`,
      );
    }
    if (type && declaration.get('type') !== type) {
      problems.push(
        `${prefix} type is ${declaration.get('type') ?? 'unset'}, expected ${type}`,
      );
    }
    if (declaration.get('default') !== defaultValue) {
      problems.push(
        `${prefix} ${describeDefault(declaration.get('default'))}, expected ${describeDefault(defaultValue)}`,
      );
    }
    return problems;
  });
}

export function collectWorkflowInputProblems(workflowYaml: string): string[] {
  try {
    const root = parseYamlDocument(workflowYaml, WORKFLOW_PATH);
    const declarations = readInputDeclarations(
      root,
      ['on', 'workflow_call', 'inputs'],
      WORKFLOW_PATH,
    );
    return collectDeclarationProblems(
      'reusable workflow inputs',
      declarations,
      PUBLIC_OPTIONS.flatMap((option): Array<[string, string | undefined]> =>
        option.workflowInput
          ? [[option.workflowInput, option.workflowDefault]]
          : [],
      ),
      'string',
    );
  } catch (error) {
    return [toErrorMessage(error)];
  }
}

/**
 * A reusable workflow declares the contract's secrets and hands each one to the
 * action step in its own variable.
 * @param workflowYaml Workflow text to check.
 * @param workflowPath Names the workflow in every problem.
 * @returns One line per problem; empty when the workflow matches the contract.
 */
export function collectWorkflowSecretProblems(
  workflowYaml: string,
  workflowPath: string,
): string[] {
  try {
    const root = parseYamlDocument(workflowYaml, workflowPath);
    const declarations = readInputDeclarations(
      root,
      ['on', 'workflow_call', 'secrets'],
      workflowPath,
    );
    const envLabel = `${workflowPath}: action step env`;
    const actionStep = findWorkflowActionStep(root, workflowPath);
    const variables = new Map(
      readMappingEntries(expectMapping(actionStep.env, envLabel), envLabel),
    );

    const problems = collectDeclarationProblems(
      `${workflowPath}: secrets`,
      declarations,
      WORKFLOW_SECRETS.map(({ name, required }) => [name, undefined, required]),
    );
    for (const name of declarations.keys()) {
      if (!WORKFLOW_SECRETS.some((secret) => secret.name === name)) {
        problems.push(
          `${workflowPath}: secrets: ${name}: not a contract secret`,
        );
      }
    }
    for (const { name, envName } of WORKFLOW_SECRETS) {
      const expression = variables.get(envName);
      const expected = secretsExpression(name);
      if (expression !== expected) {
        problems.push(
          `${envLabel}: ${envName}: ${expression ? `set from ${expression}` : 'not set'}, expected ${expected}`,
        );
      }
    }
    for (const [envName, expression] of variables) {
      const known = WORKFLOW_SECRETS.some(
        (secret) => secret.envName === envName,
      );
      // WHY: GitHub reads context names in any letter case.
      if (!known && /\bsecrets\b/i.test(expression)) {
        problems.push(
          `${envLabel}: ${envName}: set from ${expression}, not a contract secret`,
        );
      }
    }
    return problems;
  } catch (error) {
    return [toErrorMessage(error)];
  }
}

export function collectActionInputProblems(actionYaml: string): string[] {
  try {
    const root = parseYamlDocument(actionYaml, ACTION_PATH);
    const declarations = readInputDeclarations(root, ['inputs'], ACTION_PATH);
    return collectDeclarationProblems(
      'action inputs',
      declarations,
      PUBLIC_OPTIONS.flatMap((option): Array<[string, string | undefined]> =>
        option.actionInput ? [[option.actionInput, option.actionDefault]] : [],
      ),
    );
  } catch (error) {
    return [toErrorMessage(error)];
  }
}

/** The action step reads each input into its own `INPUT_*` variable. */
export function collectActionEnvProblems(actionYaml: string): string[] {
  try {
    const label = ACTION_PATH;
    const root = parseYamlDocument(actionYaml, label);
    const actionStep = findActionStep(root, label);
    const envBlock = expectMapping(actionStep.env, `${label}: action step env`);
    const inputVariables = readMappingEntries(
      envBlock,
      `${label}: action step env`,
    ).filter(([name]) => name.startsWith('INPUT_'));
    const problems: string[] = [];
    for (const option of PUBLIC_OPTIONS) {
      if (!option.actionInput) continue;
      const envName = actionEnvName(option.actionInput);
      const matches = inputVariables.filter(([name]) => name === envName);
      if (matches.length !== 1) {
        problems.push(
          `action env: ${option.actionInput}: ${envName} is set ${matches.length} times, expected once`,
        );
        continue;
      }
      if (referencedInput(matches[0][1]) !== option.actionInput) {
        problems.push(
          `action env: ${option.actionInput}: ${envName} reads ${matches[0][1]}, expected inputs['${option.actionInput}']`,
        );
      }
    }
    for (const [name] of inputVariables) {
      const known = PUBLIC_OPTIONS.some(
        (option) =>
          option.actionInput !== undefined &&
          actionEnvName(option.actionInput) === name,
      );
      if (!known) problems.push(`action env: ${name}: not a contract input`);
    }
    return problems;
  } catch (error) {
    return [toErrorMessage(error)];
  }
}
