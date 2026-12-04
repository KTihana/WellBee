import type { ButtonHTMLAttributes } from 'react';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'add' | 'light';
  size?: 'md' | 'sm';
  block?: boolean;
}

export function Button({ variant = 'secondary', size = 'md', block, className = '', type = 'button', ...rest }: Props) {
  const cls = ['ui-btn', variant !== 'secondary' && `ui-btn--${variant}`, size === 'sm' && 'ui-btn--sm', block && 'ui-btn--block', className]
    .filter(Boolean).join(' ');
  return <button type={type} className={cls} {...rest} />;
}
