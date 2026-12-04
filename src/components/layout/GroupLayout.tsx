import { NavLink, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { SectionHeader, SubTabs } from '../ui';
import type { NavGroup } from './nav';

/** Page title, then the in-page sub-tab row (phone + desktop), then the section. */
export function GroupLayout({ group }: { group: NavGroup }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const section = group.sections.find((s) => pathname.endsWith(`/${s}`)) ?? group.sections[0];
  return (
    <>
      <SectionHeader eyebrow={group.sections.length > 1 ? t(`nav.${group.key}`) : undefined} title={t(`nav.${section}`)} />
      {group.sections.length > 1 && <SubTabs label={t(`nav.${group.key}`)}>
        {group.sections.map((s) => (
          <NavLink key={s} to={`/${group.path}/${s}`} className="ui-chip">{t(`nav.${s}`)}</NavLink>
        ))}
      </SubTabs>}
      <Outlet />
    </>
  );
}
