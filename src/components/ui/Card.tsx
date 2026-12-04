import type { HTMLAttributes } from 'react';

type Tone = 'default' | 'hero' | 'fitness' | 'sleep' | 'skin';
interface Props extends HTMLAttributes<HTMLElement> { variant?: Tone }

export function Card({ variant = 'default', className = '', ...rest }: Props) {
  const cls = ['ui-card', variant !== 'default' && 'ui-card--hero', variant !== 'default' && variant !== 'hero' && `ui-card--${variant}`, className]
    .filter(Boolean).join(' ');
  return <section className={cls} {...rest} />;
}
