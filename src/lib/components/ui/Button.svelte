<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { tapPulse } from '$lib/actions/tapPulse';

  interface Props extends HTMLButtonAttributes {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    children: Snippet;
  }

  let { variant = 'primary', class: className = '', children, ...rest }: Props = $props();

  const variants = {
    primary:
      'bg-accent-primary text-white hover:bg-accent-primary-hover disabled:bg-bg-surface disabled:text-text-muted',
    // [CONTRAST FIX] Тонкая обводка + поверхность `bg-card` (как у малых квадратных кнопок
    // дока): в тёмной теме широкая кнопка «Назад» больше не сливается с подложкой.
    secondary:
      'border-border-subtle bg-bg-card text-text-primary border hover:bg-bg-card-hover disabled:opacity-50',
    ghost: 'bg-transparent text-text-secondary disabled:opacity-50',
    danger: 'bg-red-500 text-white disabled:opacity-50'
  } as const;
</script>

<button
  type="button"
  class="ease-spring inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-5 text-base font-semibold transition-[background-color,color,box-shadow] duration-200 disabled:cursor-not-allowed {variants[
    variant
  ]} {className}"
  use:tapPulse
  {...rest}
>
  {@render children()}
</button>
