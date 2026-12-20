import { Navigate, useLocation } from 'react-router';

/** Old route that moved: sends to the new one keeping the query string and the hash, so bookmarks and links still work. */
export const LegacyRedirect = ({ to }: { to: string }) => {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
};
