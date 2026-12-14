import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Apple, Bell, CalendarDays, CheckCircle2, CupSoda, Droplet, Heart, Leaf, Moon, Pill, Sparkles, Syringe, Utensils, Zap } from 'lucide-react';
import '../features/reminders/strings';
import { ensureReminders } from '../lib/reminders/permission';
import { BeeWordmark } from '../components/brand/BeeMark.tsx';
import { PinSwitch } from '../features/lock/PinSwitch';
import { UpdateCard } from '../features/settings/UpdateCard';
import { Button, Card, Disclosure, Segmented, SortableStack, SwitchRow } from '../components/ui';
import { GROUPS } from '../components/layout/nav';
import { TEXT_SIZES } from '../lib/a11y';
import { SECTION_KEYS, sectionOff, toggleSection, useHiddenSections } from '../lib/sections';
import { GoalsCard, PregnancyCard } from '../features/customize/GoalsCard';
import { OrderCard } from '../features/customize/OrderCard';
import '../features/habits/strings.ts';
import '../features/customize/strings';
import '../features/customize/customize.css';
import { Link } from 'react-router';
import { DnaSettingsCard } from '../features/dna/DnaSettingsCard';
import { BackupSettings } from '../features/backup/BackupSettings';
import '../features/backup/strings';
import { DevicesCard } from '../features/sync/DevicesCard';
import { RestartCard } from '../features/restart/RestartCard';
import '../features/setup/strings';
import '../features/nutrition/strings';
import { THEME_CHOICES, useSettings, type Lang, type ThemeChoice } from '../store/settings';
import { isBlueLightActive } from '../lib/theme';
import { enterSample, exitSample, isSampleMode } from '../lib/sample/mode';
import '../features/sample/strings';
import { LiveUvRows } from '../features/skincare/LiveUvRows';
import { useRoutineItems } from '../features/skincare/hooks';
import { putOnToday } from '../features/skincare/actions';

const TODAY_CARD_ROWS = [
  { id: 'summary', icon: CheckCircle2 },
  { id: 'checkin', icon: Heart },
  { id: 'lastnight', icon: Moon },
  { id: 'period', icon: Droplet },
  { id: 'actions', icon: Zap },
  { id: 'plan', icon: CalendarDays },
  { id: 'care', icon: Sparkles },
  { id: 'supplements', icon: Pill },
  { id: 'staples', icon: Apple },
  { id: 'eaten', icon: Utensils },
  { id: 'water', icon: Droplet },
  { id: 'teas', icon: CupSoda },
  { id: 'habits', icon: Leaf },
  { id: 'peptides', icon: Syringe },
] as const;

const THEME_KEY: Record<ThemeChoice, string> = { light: 'themeLight', lavender: 'themeLavender', meadow: 'themeMeadow', mono: 'themeMono' };
const LANG_NAME: Record<Lang, string> = { hr: 'Hrvatski', en: 'English' };
const ICON = Object.fromEntries(GROUPS.map((g) => [g.key, g.icon]));

/** The one Settings page: data (devices, backup, restart), you (profile, pregnancy, foods, goals, sections, reminders), preferences (theme, language, text size, PIN), DNA, About. */
export function Settings() {
  const { t } = useTranslation();
  const s = useSettings();
  const [remindNote, setRemindNote] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const toggleReminders = async () => {
    if (s.remindersOn) { s.setRemindersOn(false); setRemindNote(null); return; }
    const p = await ensureReminders();
    setRemindNote(p === 'granted' ? null : p === 'unsupported' ? t('reminders.unsupported') : t('reminders.denied'));
  };
  const sample = isSampleMode();
  const hidden = useHiddenSections();
  const routineItems = useRoutineItems();
  const skinOnToday = (['am', 'pm'] as const).some((k) => !!routineItems[k] && !routineItems[k]!.archived);
  const toggle = (k: string) => s.setHiddenSections(toggleSection(hidden, k));
  const fixed = (k: 'today' | 'settings') => { const Icon = ICON[k]; return (
    <div className="switch-row switch-row--fixed" key={k} data-testid={`section-fixed-${k}`}>
      <span className="switch-row__label"><Icon className="opt__icon" aria-hidden="true" />{t(`nav.${k}`)}</span><span className="ui-muted">{t('customize.always')}</span>
    </div>); };
  // One page, in one order: your data, then you and the app, then DNA, then About.
  return (
    <SortableStack pageId="settings-one" className="page-grid settings-grid settings-flow" items={[
      { id: 'updates', node: <UpdateCard /> },
      ...(sample ? [] : [{ id: 'devices', node: <DevicesCard /> }, { id: 'backup', node: <BackupSettings /> }]),
      { id: 'sample', node: (
        <Card className="ui-stack" data-testid="sample-card">
          <div className="ui-card__title">{t('sample.title')}</div>
          <p className="ui-muted settings-note">{sample ? t('sample.on') : t('sample.sub')}</p>
          {sample ? <Button onClick={exitSample} data-testid="sample-back">{t('sample.exit')}</Button> : <Button onClick={enterSample} data-testid="sample-open">{t('sample.open')}</Button>}
        </Card>) },
      ...(sample ? [] : [{ id: 'restart', node: <RestartCard /> }]),
      { id: 'profile', node: (
        <Card>
          <div className="ui-card__title">{t('setup.editProfile')}</div>
          <p className="ui-muted settings-note">{t('setup.editProfileSub')}</p>
          <Link className="ui-btn" to="/setup">{t('setup.editProfile')}</Link>
        </Card>) },
      { id: 'pregnancy', node: <PregnancyCard /> },
      { id: 'goals', node: <GoalsCard /> },
      { id: 'cards', node: (
        <Card className="ui-stack" data-testid="customize-cards">
          <div className="ui-card__title">{t('customize.todayCards')}</div>
          {TODAY_CARD_ROWS.map(({ id, icon: Icon }) => {
            const key = id === 'habits' ? 'habits' : `today:${id}`;
            return <SwitchRow key={id} label={t(`customize.cards.${id}`)} icon={<Icon className="opt__icon" aria-hidden="true" />} on={!hidden.includes(key)} onToggle={() => toggle(key)} testId={`card-${id}`} />;
          })}
          <SwitchRow label={t('nav.skincare')} icon={<Sparkles className="opt__icon" aria-hidden="true" />} on={skinOnToday} onToggle={() => void putOnToday(!skinOnToday)} testId="card-skincare" />
        </Card>) },
      { id: 'sections', node: (
        <Card className="ui-stack" data-testid="customize-sections">
          <div className="ui-card__title">{t('customize.sections')}</div>
          {fixed('today')}
          {SECTION_KEYS.map((k) => {
            const Icon = ICON[k];
            return <SwitchRow key={k} label={t(`nav.${k}`)} icon={<Icon className="opt__icon" aria-hidden="true" />} on={!sectionOff(hidden, k)} onToggle={() => toggle(k)} testId={`section-${k}`} />;
          })}
          {fixed('settings')}
        </Card>) },
      { id: 'reminders', node: (
        <Card className="ui-stack" data-testid="reminders-card">
          <div className="ui-card__title">{t('reminders.title')}</div>
          <SwitchRow label={t('reminders.allow')} icon={<Bell className="opt__icon" aria-hidden="true" />} on={s.remindersOn} onToggle={() => void toggleReminders()} testId="reminders-master" />
          <p className="ui-muted settings-note">{remindNote ?? t('reminders.allowNote')}</p>
          <p className="ui-muted settings-note">{t('reminders.openNote')}</p>
        </Card>) },
      { id: 'prefs', node: (
        <Card className="ui-stack" data-testid="settings-prefs">
          <div className="ui-card__title">{t('settings.prefs')}</div>
          <Segmented className="seg--2col" label={t('settings.theme')} value={s.theme} onChange={s.setTheme} options={THEME_CHOICES.map((c) => ({ value: c, label: t(`settings.${THEME_KEY[c]}`), testId: `theme-${c}` }))} />
          <SwitchRow label={t('settings.blueLight')} icon={<Moon className="opt__icon" aria-hidden="true" />} on={s.blueLight.on} onToggle={() => s.setBlueLight({ ...s.blueLight, on: !s.blueLight.on })} testId="settings-bluelight" />
          <p className="ui-muted settings-note">{t('settings.blueLightSub')}{isBlueLightActive(s.blueLight) ? ` · ${t('settings.blueLightActive')}` : ''}</p>
          {s.blueLight.on && (
            <div className="night-times" data-testid="settings-bluelight-times">
              <label className="field">
                <span className="field__label">{t('settings.blueLightFrom')}</span>
                <input type="time" className="ui-input field__input" value={s.blueLight.start} onChange={(e) => s.setBlueLight({ ...s.blueLight, start: e.target.value || '21:00' })} data-testid="bluelight-start" />
              </label>
              <label className="field">
                <span className="field__label">{t('settings.blueLightTo')}</span>
                <input type="time" className="ui-input field__input" value={s.blueLight.end} onChange={(e) => s.setBlueLight({ ...s.blueLight, end: e.target.value || '07:00' })} data-testid="bluelight-end" />
              </label>
            </div>
          )}
          <Segmented<Lang> label={t('settings.language')} value={s.lang} onChange={s.setLang} options={(['hr', 'en'] as Lang[]).map((l) => ({ value: l, label: LANG_NAME[l], testId: `lang-${l}` }))} />
          <Segmented label={t('a11y.textSize')} value={s.textSize} onChange={s.setTextSize} options={TEXT_SIZES.map((z) => ({ value: z, label: t(`a11y.${z}`) }))} />
          <PinSwitch />
        </Card>) },
      { id: 'order', node: <OrderCard /> },
      { id: 'dna', node: <DnaSettingsCard /> },
      { id: 'more', node: (
        <Card className="ui-stack" data-testid="settings-more">
          <div className="ui-card__title">{t('settings.online')}</div>
          <SwitchRow label={t('settings.barcode')} on={s.onlineBarcode} onToggle={() => s.setOnlineBarcode(!s.onlineBarcode)} />
          <LiveUvRows />
          <Disclosure open={moreOpen} onToggle={() => setMoreOpen((v) => !v)} testId="settings-more-toggle">
            {t('settings.about')}
          </Disclosure>
          {moreOpen && (
            <div className="ui-stack about" data-testid="about">
              <BeeWordmark size={30} />
              <div className="ui-muted">{t('settings.aboutFood')}</div>
              <p className="ui-muted about__line">{t('settings.aboutOff')}</p>
              <p className="ui-muted about__line">{t('settings.aboutUsda')}</p>
              <p className="ui-muted about__line">{t('settings.aboutGi')}</p>
            </div>
          )}
        </Card>) },
    ]} />
  );
}
