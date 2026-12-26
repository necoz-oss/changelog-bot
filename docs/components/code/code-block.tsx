import { Highlight, Prism, themes } from 'prism-react-renderer';
import { cn } from '@/lib/utils';

// prism-react-renderer ships YAML, but not Bash. Register the small shell
// grammar used by the Quick Start examples on the same Prism instance.
Prism.languages.bash ??= {
  comment: /#.*/,
  string: {
    pattern: /("|')(?:\\[\s\S]|(?!\1)[^\\])*\1/,
    greedy: true,
  },
  'class-name': /@[\w-]+\/[\w-]+(?:@[\w.-]+)?/,
  function: /\b(?:pnpm|npm|npx|node|git)\b/,
  parameter: { pattern: /--[\w-]+/, alias: 'keyword' },
  keyword: /\b(?:HEAD|true|false)\b/,
  number: /\b\d+(?:\.\d+)+(?:-[\w.-]+)?\b/,
  operator: /\\$/,
};

const yamlGrammar = Prism.languages.yaml;
const yamlKeyGrammar = (yamlGrammar as Record<string, unknown> | undefined)
  ?.key;
if (
  yamlKeyGrammar &&
  typeof yamlKeyGrammar === 'object' &&
  !Array.isArray(yamlKeyGrammar)
) {
  (yamlKeyGrammar as { alias: string }).alias = 'property';
}

export type CodeBlockProps = {
  /** Source code rendered inside the block. */
  code: string;
  /** Language token used for Prism syntax highlighting. */
  language?: string;
  /** Additional classes applied to the pre element. */
  className?: string;
};

export function CodeBlock({
  code,
  language,
  className: extraClassName,
}: CodeBlockProps) {
  const lang = language ?? 'ts';

  return (
    <Highlight code={code} language={lang} theme={themes.nightOwl}>
      {({
        className: prismClassName,
        style,
        tokens,
        getLineProps,
        getTokenProps,
      }) => (
        <pre
          className={cn(
            'code-block w-full max-w-full overflow-x-auto rounded-md border bg-zinc-50 p-4 text-sm dark:bg-zinc-900',
            extraClassName,
            prismClassName,
          )}
          style={{ ...style, background: 'transparent' }}
        >
          {tokens.map((line, index) => {
            const lineProps = getLineProps({ line });
            return (
              <div
                key={`${line}-${index}`}
                {...lineProps}
                className={cn(
                  'px-2 -mx-2 rounded-sm whitespace-pre',
                  lineProps.className,
                )}
              >
                {line.map((token, key) => {
                  const tokenProps = getTokenProps({ token });
                  return <span key={key} {...tokenProps} />;
                })}
              </div>
            );
          })}
        </pre>
      )}
    </Highlight>
  );
}
