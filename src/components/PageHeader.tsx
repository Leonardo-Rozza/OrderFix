import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Parent page, for screens that are not in the navigation. */
  back?: { to: string; label: string };
  /** For pages that announce a change by moving the focus to the title. */
  headingRef?: Ref<HTMLHeadingElement>;
  centered?: boolean;
}

/** Visible page title of the in-app screens that draw their own h1 (`ownHeading`). */
export const PageHeader = ({ title, description, back, headingRef, centered = false }: PageHeaderProps) => (
  <div className={`min-w-0 [overflow-wrap:anywhere] ${centered ? 'text-center' : ''}`}>
    {back ? (
      <Link to={back.to} className="inline-flex min-h-11 items-center rounded-md text-sm font-bold text-primary underline focus-visible:outline focus-visible:outline-primary">
        <span aria-hidden="true">←&nbsp;</span>{back.label}
      </Link>
    ) : null}
    <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className="text-[22px] font-extrabold tracking-tight outline-none">{title}</h1>
    {description ? <p className={`mt-1 text-sm leading-6 text-text-2 ${centered ? 'mx-auto max-w-[52ch]' : ''}`}>{description}</p> : null}
  </div>
);
