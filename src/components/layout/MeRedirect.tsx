import { Navigate, useLocation } from 'react-router';
import { meTarget } from './nav';

/** Old /me/... links (reminders, bookmarks, shared links) go to the page's new home, keeping ?query and #hash. */
export function MeRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to={{ pathname: meTarget(pathname.replace(/^\/me\/?/, '')), search, hash }} replace />;
}
