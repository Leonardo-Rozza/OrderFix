import type { ReactNode } from 'react';
import { pageTitle } from './ui';

interface PageToolbarProps {
  title: string;
  /** Search, selectors and secondary buttons, in reading order. */
  children?: ReactNode;
  /** The main action of the page, always at the end of the row. */
  action?: ReactNode;
}

/**
 * Title and tools of a section, on one row. Pages that use it pass `ownHeading` to DashboardLayout.
 * On the phone the title is for screen readers only (the bottom bar already names the section) and the tools stack.
 */
export const PageToolbar = ({ title, children, action }: PageToolbarProps) => {
  const alone = !children && !action;
  // `lg:not-sr-only` clears the margins, also the one that separates the title from the content below it.
  const heading = (
    <h1 className={`${pageTitle} sr-only text-[30px] lg:not-sr-only lg:flex lg:min-h-11 lg:shrink-0 lg:items-center ${alone ? 'lg:mb-4!' : ''}`}>{title}</h1>
  );
  if (alone) return heading;

  // Buttons and links get a fixed height here because the shared button classes drop theirs from `sm` up.
  return (
    <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap sm:items-start lg:gap-x-4">
      {heading}
      <div className="contents sm:flex sm:min-h-11 sm:min-w-0 sm:flex-1 sm:flex-wrap sm:items-center sm:gap-3 [&>a]:h-11 [&>button]:h-11">{children}</div>
      {/* On the phone it takes what is left of the last row, or a row of its own when it does not fit. */}
      {action ? (
        <div className="grow sm:ml-auto sm:shrink-0 sm:grow-0 [&>button]:h-11 [&>button]:w-full sm:[&>button]:w-auto">{action}</div>
      ) : null}
    </div>
  );
};
