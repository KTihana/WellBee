import type { ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> { active?: boolean }

export function Chip({ active, className = '', type = 'button', ...rest }: Props) {
  const cls = ['ui-chip', active && 'ui-chip--active', className].filter(Boolean).join(' ');
  return <button type={type} aria-pressed={active} className={cls} {...rest} />;
}
