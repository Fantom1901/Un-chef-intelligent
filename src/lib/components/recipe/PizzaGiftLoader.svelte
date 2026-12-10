<script lang="ts">
  /**
   * Чисто векторная SVG-анимация (Telegram Gifts / TGS aesthetic).
   * 4 слоя: аура+спарклы → левитирующая пицца → каскад топпингов → пар+блик.
   * Анимируются только transform/opacity (GPU), без видео и GIF.
   */
  export interface PizzaAnimConfig {
    floatDuration: number;     // сек (левитация пиццы)
    dropDuration: number;      // сек (падение топпингов)
    dropStagger: number;       // множитель задержки (1 = штатные 300ms, 0.5 = в 2 раза быстрее)
    dropEasing: string;        // кривая падения топпингов
    steamDuration: number;     // сек (анимация пара)
    sparkleDuration: number;   // сек (мерцание звёздочек)
    glossDuration: number;     // сек (проход блика)
    paused: boolean;           // пауза всех анимаций
    showHalo: boolean;
    showSparkles: boolean;
    showToppings: boolean;
    showSteam: boolean;
    showGloss: boolean;
  }

  let { config }: { config?: Partial<PizzaAnimConfig> } = $props();

  const SPARKLES = [
    { x: 44, y: 62, delay: 0, scale: 1 },
    { x: 226, y: 54, delay: 320, scale: 0.8 },
    { x: 252, y: 152, delay: 640, scale: 1.1 },
    { x: 30, y: 168, delay: 900, scale: 0.9 },
    { x: 74, y: 234, delay: 1180, scale: 0.75 },
    { x: 210, y: 238, delay: 1450, scale: 1 },
    { x: 140, y: 24, delay: 1700, scale: 0.85 }
  ];

  const TOPPINGS: { x: number; y: number; delay: number; kind: 'pepperoni' | 'basil' | 'olive' | 'cheese' }[] = [
    { x: 108, y: 118, delay: 0, kind: 'pepperoni' },
    { x: 172, y: 116, delay: 300, kind: 'basil' },
    { x: 140, y: 152, delay: 600, kind: 'olive' },
    { x: 104, y: 168, delay: 900, kind: 'pepperoni' },
    { x: 176, y: 166, delay: 1200, kind: 'basil' },
    { x: 136, y: 192, delay: 1500, kind: 'olive' },
    { x: 152, y: 128, delay: 1750, kind: 'cheese' }
  ];

  const SPARKLE_PATH =
    'M0 -9 C1.4 -3 3 -1.4 9 0 C3 1.4 1.4 3 0 9 C-1.4 3 -3 1.4 -9 0 C-3 -1.4 -1.4 -3 0 -9 Z';

  const STEAM = [
    { x: 112, y: 66, delay: 0 },
    { x: 140, y: 56, delay: 420 },
    { x: 168, y: 66, delay: 840 }
  ];

  const stagger = $derived(config?.dropStagger ?? 1);
  const playState = $derived(config?.paused ? 'paused' : 'running');

  // Собираем CSS-переменные только если передан config
  const cssVars = $derived(
    config
      ? [
          config.floatDuration != null ? `--override-float-dur: ${config.floatDuration}s` : '',
          config.dropDuration != null ? `--override-drop-dur: ${config.dropDuration}s` : '', config.dropEasing ? `--override-drop-ease: ${config.dropEasing}` : '',
          config.steamDuration != null ? `--override-steam-dur: ${config.steamDuration}s` : '', config.sparkleDuration != null ? `--override-sparkle-dur: ${config.sparkleDuration}s` : '',
          config.glossDuration != null ? `--override-gloss-dur: ${config.glossDuration}s` : '', `--override-play-state: ${playState}`
        ]
          .filter(Boolean)
          .join('; ')
      : ''
  );
</script>

<svg
  viewBox="0 0 280 280"
  class="pizza-svg h-full w-full"
  class:has-overrides={Boolean(config)}
  style={cssVars}
  role="img"
  aria-label="Готовим рецепт"
>
  <defs>
    <radialGradient id="pizzaHalo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="rgba(255, 255, 255, 0.5)" />
      <stop offset="55%" stop-color="rgba(255, 255, 255, 0.18)" />
      <stop offset="100%" stop-color="rgba(255, 255, 255, 0)" />
    </radialGradient>
    <linearGradient id="pizzaCrust" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f7cd86" />
      <stop offset="100%" stop-color="#d98a3f" />
    </linearGradient>
    <radialGradient id="pizzaCheese" cx="42%" cy="36%" r="72%">
      <stop offset="0%" stop-color="#fff1bd" />
      <stop offset="100%" stop-color="#ffc85c" />
    </radialGradient>
    <radialGradient id="pizzaPepperoni" cx="38%" cy="32%" r="72%">
      <stop offset="0%" stop-color="#e35a3c" />
      <stop offset="100%" stop-color="#a82a1c" />
    </radialGradient>
    <linearGradient id="pizzaGloss" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="rgba(255, 255, 255, 0)" />
      <stop offset="50%" stop-color="rgba(255, 255, 255, 0.7)" />
      <stop offset="100%" stop-color="rgba(255, 255, 255, 0)" />
    </linearGradient>
    <clipPath id="pizzaClip">
      <circle cx="140" cy="150" r="86" />
    </clipPath>
  </defs>

  <!-- Слой 1: сияющая аура -->
  {#if config?.showHalo ?? true}
    <circle
      cx="140"
      cy="150"
      r="118"
      fill="url(#pizzaHalo)"
      class="animate-halo"
      style="transform-box: view-box; transform-origin: 140px 150px"
    />
  {/if}

  <!-- Слой 1: четырехконечные спарклы -->
  {#if config?.showSparkles ?? true}
    {#each SPARKLES as spark, i (i)}
      <g transform="translate({spark.x} {spark.y}) scale({spark.scale})">
        <path
          d={SPARKLE_PATH}
          fill="#ffffff"
          class="animate-sparkle"
          style="transform-box: fill-box; transform-origin: center; animation-delay: {Math.round(spark.delay * stagger)}ms"
        />
      </g>
    {/each}
  {/if}

  <!-- Тень под пиццей -->
  <ellipse cx="140" cy="252" rx="74" ry="11" fill="rgba(0, 0, 0, 0.18)" />

  <!-- Слой 2: левитирующая пицца -->
  <g class="animate-float" style="transform-box: view-box; transform-origin: 140px 150px">
    <circle cx="140" cy="150" r="86" fill="url(#pizzaCrust)" />
    <circle cx="140" cy="150" r="86" fill="none" stroke="#bd6f2f" stroke-width="2.5" />
    <circle cx="140" cy="150" r="76" fill="#d6432a" />
    <circle cx="140" cy="150" r="72" fill="url(#pizzaCheese)" />

    <!-- Слой 3: каскадное пружинное падение топпингов -->
    {#if config?.showToppings ?? true}
      <g clip-path="url(#pizzaClip)">
        {#each TOPPINGS as item, i (i)}
          <g transform="translate({item.x} {item.y})">
            <g
              class="animate-drop"
              style="transform-box: fill-box; transform-origin: center; animation-delay: {Math.round(item.delay * stagger)}ms"
            >
              {#if item.kind === 'pepperoni'}
                <circle r="13" fill="url(#pizzaPepperoni)" />
                <circle cx="-4" cy="-3" r="1.7" fill="#7d1c10" />
                <circle cx="5" cy="2" r="1.4" fill="#7d1c10" />
                <circle cx="-1" cy="7" r="1.2" fill="#7d1c10" />
              {:else if item.kind === 'basil'}
                <path d="M0 -12 C8 -6 8 6 0 12 C-8 6 -8 -6 0 -12 Z" fill="#3f9d54" />
                <path d="M0 -9 L0 9" stroke="#2f7a3f" stroke-width="1.4" stroke-linecap="round" />
              {:else if item.kind === 'olive'}
                <circle r="9" fill="none" stroke="#4c5a34" stroke-width="5" />
              {:else}
                <ellipse rx="10" ry="6.5" fill="url(#pizzaCheese)" stroke="#e0a83f" stroke-width="1.2" />
              {/if}
            </g>
          </g>
        {/each}
      </g>
    {/if}

    <!-- Слой 4a: ароматный пар -->
    {#if config?.showSteam ?? true}
      {#each STEAM as puff, i (i)}
        <g transform="translate({puff.x} {puff.y})">
          <path
            d="M0 0 C -7 -7 7 -14 0 -22"
            fill="none"
            stroke="rgba(255, 255, 255, 0.85)"
            stroke-width="4"
            stroke-linecap="round"
            class="animate-steam"
            style="transform-box: fill-box; transform-origin: center; animation-delay: {Math.round(puff.delay * stagger)}ms"
          />
        </g>
      {/each}
    {/if}

    <!-- Слой 4b: глянцевый блик по контуру пиццы -->
    {#if config?.showGloss ?? true}
      <g clip-path="url(#pizzaClip)">
        <rect
          x="52"
          y="64"
          width="56"
          height="172"
          fill="url(#pizzaGloss)"
          class="animate-gloss"
          style="transform-box: view-box"
        />
      </g>
    {/if}
  </g>
</svg>

<style>
  .pizza-svg.has-overrides :is(.animate-halo, .animate-sparkle, .animate-float, .animate-drop, .animate-steam, .animate-gloss) {
    animation-play-state: var(--override-play-state, running);
  }

  .pizza-svg.has-overrides .animate-float {
    animation-duration: var(--override-float-dur);
  }

  .pizza-svg.has-overrides .animate-drop {
    animation-duration: var(--override-drop-dur);
    animation-timing-function: var(--override-drop-ease);
  }

  .pizza-svg.has-overrides .animate-steam {
    animation-duration: var(--override-steam-dur);
  }

  .pizza-svg.has-overrides .animate-sparkle {
    animation-duration: var(--override-sparkle-dur);
  }

  .pizza-svg.has-overrides .animate-gloss {
    animation-duration: var(--override-gloss-dur);
  }
</style>