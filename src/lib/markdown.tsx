import { Fragment, type ReactNode } from 'react';

/**
 * Tiny, safe Markdown renderer for the legal documents. It supports headings
 * (#, ##, ###), paragraphs, "- " lists, **bold** and [text](href), and builds
 * React elements only: raw HTML stays literal text and never reaches the DOM
 * as markup.
 */

/** Relative paths ("/x", never "//x" or "/\x") and https URLs are the only links allowed. */
const safeHref = (href: string): { href: string; external: boolean } | null => {
  // Browsers strip tabs and newlines while parsing, which would turn "/<tab>/x" into "//x".
  if (/[\s\p{Cc}]/u.test(href)) return null;
  if (/^\/(?![/\\])/.test(href)) return { href, external: false };
  if (/^https:\/\/[^\s]+$/i.test(href)) return { href, external: true };
  return null;
};

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]*)\)/g;

const renderInline = (text: string): ReactNode[] => {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      nodes.push(<strong key={key++}>{match[1]}</strong>);
    } else {
      const target = safeHref(match[3]);
      nodes.push(target
        ? <a key={key++} href={target.href} className="font-semibold text-primary underline"
            {...(target.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{match[2]}</a>
        : <Fragment key={key++}>{match[2]}</Fragment>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
};

const headingClass: Record<1 | 2 | 3, string> = {
  1: 'mb-3 text-2xl font-extrabold tracking-tight',
  2: 'mb-2 mt-6 text-lg font-extrabold',
  3: 'mb-2 mt-4 text-base font-bold',
};

export const Markdown = ({ source }: { source: string }) => {
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let items: string[] = [];
  const flush = () => {
    if (paragraph.length) {
      blocks.push(<p key={blocks.length} className="mb-3 leading-relaxed">{renderInline(paragraph.join(' '))}</p>);
      paragraph = [];
    }
    if (items.length) {
      blocks.push(<ul key={blocks.length} className="mb-3 list-disc space-y-1 pl-6 leading-relaxed">
        {items.map((item, index) => <li key={index}>{renderInline(item)}</li>)}
      </ul>);
      items = [];
    }
  };

  for (const raw of source.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trim();
    const heading = /^(#{1,3})\s+(.+)$/.exec(line);
    const item = /^[-*]\s+(.+)$/.exec(line);
    if (!line) {
      flush();
    } else if (heading) {
      flush();
      const level = heading[1].length as 1 | 2 | 3;
      const Tag = `h${level}` as const;
      blocks.push(<Tag key={blocks.length} className={headingClass[level]}>{renderInline(heading[2])}</Tag>);
    } else if (item) {
      if (paragraph.length) flush();
      items.push(item[1]);
    } else {
      if (items.length) flush();
      paragraph.push(line);
    }
  }
  flush();
  return <div className="text-[15px] text-text">{blocks}</div>;
};
