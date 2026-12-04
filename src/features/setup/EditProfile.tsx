import { useNavigate } from 'react-router';
import { Setup } from './Setup.tsx';

/** Route /setup: the same flow, reached from Settings > Edit my profile. */
export function EditProfile() {
  const navigate = useNavigate();
  return <Setup mode="edit" onDone={() => navigate('/settings/settings')} />;
}
