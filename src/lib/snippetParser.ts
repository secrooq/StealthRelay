export interface ParsedSnippetNode {
  tag: 'meta' | 'link' | 'script' | 'noscript' | 'raw';
  attrs: Record<string, string>;
  innerHtml?: string;
}

function parseAttributes(rawAttrs: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttrs)) !== null) {
    const key = match[1].toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = val;
  }
  return attrs;
}

/**
 * Safely parses HTML snippet blocks (<meta>, <link>, <script>, <noscript>)
 * so Server Components can render valid elements inside <head> or <body>
 * without nesting invalid <div> wrappers inside <head>.
 */
export function parseHtmlSnippetNodes(html: string): ParsedSnippetNode[] {
  const cleaned = String(html || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  if (!cleaned) return [];

  const nodes: ParsedSnippetNode[] = [];
  const tokenRegex =
    /<(script|noscript)\b([^>]*)>([\s\S]*?)<\/\1>|<(meta|link)\b([^>]*?)\/?\s*>/gi;

  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const leftover = cleaned.slice(lastIndex, match.index).trim();
      if (leftover) {
        nodes.push({ tag: 'raw', attrs: {}, innerHtml: leftover });
      }
    }

    if (match[1]) {
      const tag = match[1].toLowerCase() as 'script' | 'noscript';
      nodes.push({
        tag,
        attrs: parseAttributes(match[2] || ''),
        innerHtml: (match[3] || '').trim(),
      });
    } else if (match[4]) {
      const tag = match[4].toLowerCase() as 'meta' | 'link';
      nodes.push({
        tag,
        attrs: parseAttributes(match[5] || ''),
      });
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    const tail = cleaned.slice(lastIndex).trim();
    if (tail) {
      nodes.push({ tag: 'raw', attrs: {}, innerHtml: tail });
    }
  }

  return nodes;
}
