import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import './i18n';
import './styles/index.css';
import { router } from './routes';
import { LockGate } from './features/lock';
import { SetupGate } from './features/setup/SetupGate';
import { BackupRunner } from './features/backup/BackupRunner';
import { SyncRunner } from './features/sync/SyncRunner';
import { ReminderRunner } from './features/reminders/ReminderRunner';
import { WarmRunner } from './features/warm/WarmRunner';
import { RestartRunner } from './features/restart/RestartRunner';
import { isSampleMode } from './lib/sample/mode';
import { SampleBanner } from './features/sample/SampleBanner';
import { useThemeSync } from './lib/theme';
import { useA11ySync } from './lib/a11y';
import { registerServiceWorker } from './lib/sw/register';
import { initNative } from './lib/native/boot';
import { getInstalledOn } from './features/report/areas';
import { initAutoSteps } from './lib/fitness/autoSteps';

{
  const d = new Date();
  getInstalledOn(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
}
initAutoSteps();

// Keyboard modality: the focus ring (see styles/index.css) only shows after a Tab/arrow key, never after a click or tap (Safari
// reports :focus-visible on some clicks and on inputs).
const html = document.documentElement;
window.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) html.classList.add('kbd'); }, true);
for (const ev of ['pointerdown', 'mousedown', 'touchstart']) window.addEventListener(ev, () => html.classList.remove('kbd'), true);

registerServiceWorker();
void initNative().catch(() => { /* no native bridge: the app still works */ });

if (isSampleMode()) document.documentElement.classList.add('sample-on'); // reserve the strip's space from the first paint

function Root() {
  useThemeSync();
  useA11ySync();
  return <><SampleBanner /><LockGate><SetupGate><RouterProvider router={router} />{!isSampleMode() && <><BackupRunner /><SyncRunner /><ReminderRunner /></>}<RestartRunner /><WarmRunner /></SetupGate></LockGate></>;
}

// Dev HMR re-runs this module; calling createRoot() again on the same container made two roots fight over the DOM
// ("NotFoundError: The object can not be found here" in removeChildFromContainer). Keep one root across re-runs.
const root: Root = import.meta.hot?.data.root ?? createRoot(document.getElementById('root')!);
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(<StrictMode><Root /></StrictMode>);
