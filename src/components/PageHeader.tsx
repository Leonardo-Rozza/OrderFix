import type { ReactNode, Ref } from 'react';
import { Link } from 'react-router';
import { pageTitle } from './ui';

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Parent page, for screens that are not in the navigation. */
  back?: { to: string; label: string };
  /** For pages that announce a change by moving the focus to the title. */
  headingRef?: Ref<HTMLHeadingElement>;
}

/** Visible page title of the in-app screens that draw their own h1 (`ownHeading`). */
export const PageHeader = ({ title, description, back, headingRef }: PageHeaderProps) => (
  <div className="min-w-0 [overflow-wrap:anywhere]">
    {back ? (
      <Link to={back.to} className="inline-flex min-h-11 items-center rounded-md text-sm font-bold text-primary underline focus-visible:outline focus-visible:outline-primary">
        <span aria-hidden="true">←&nbsp;</span>{back.label}
      </Link>
    ) : null}
    <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined} className={`${pageTitle} text-[24px] outline-none lg:text-[30px]`}>{title}</h1>
    {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-text-2">{description}</p> : null}
  </div>
);
