<script lang="ts">
  export interface PotAnimConfig {
    boilDuration: number;     // сек (ритм кипения)
    lidLift: number;          // px (высота подброса крышки)
    lidTilt: number;          // deg (угол наклона крышки)
    potSquash: number;        // 0..0.08 (упругая деформация корпуса)
    steamDuration: number;    // сек (скорость клубов пара)
    easing: string;           // кривая анимации крышки
    paused: boolean;
    showGlow: boolean;
    showSteam: boolean;
    showBubbles: boolean;
  }

  let { config }: { config?: Partial<PotAnimConfig> } = $props();

  const c = $derived({
    boilDuration: config?.boilDuration ?? 1.8,
    lidLift: config?.lidLift ?? 15,
    lidTilt: config?.lidTilt ?? 2.5,
    potSquash: config?.potSquash ?? 0.02,
    steamDuration: config?.steamDuration ?? 1.8,
    easing: config?.easing ?? 'cubic-bezier(0.2, 0.85, 0.3, 1)',
    paused: config?.paused ?? false,
    showGlow: config?.showGlow ?? true,
    showSteam: config?.showSteam ?? true,
    showBubbles: config?.showBubbles ?? true
  });

  // Фигурные клубы пара, вылетающие из-под крышки слева, по центру и справа
  const STEAM_PUFFS = [
    { x: 86, y: 122, delay: 0.05, dx: -26, scale: 1.05 },
    { x: 194, y: 122, delay: 0.45, dx: 26, scale: 1.05 },
    { x: 112, y: 118, delay: 0.85, dx: -16, scale: 0.9 },
    { x: 168, y: 118, delay: 1.25, dx: 16, scale: 0.9 }
  ];

  // Пузырьки кипящего бульона внутри горловины
  const BROTH_BUBBLES = [
    { cx: 108, cy: 125, r: 4.5, delay: 0.1 },
    { cx: 136, cy: 128, r: 5.5, delay: 0.45 },
    { cx: 166, cy: 124, r: 4, delay: 0.8 },
    { cx: 122, cy: 121, r: 3.5, delay: 1.1 }
  ];

  // Фирменная 4-конечная звезда (пасхалка ИИ)
  const SPARK_PATH =
    'M0 -11 C1.8 -3.2 3.2 -1.8 11 0 C3.2 1.8 1.8 3.2 0 11 C-1.8 3.2 -3.2 1.8 -11 0 C-3.2 -1.8 -1.8 -3.2 0 -11 Z';

  // Фигурное векторное облачко пара
  const CLOUD_PATH =
    'M-12 4 C-16 4 -18 -1 -14 -4 C-13 -9 -6 -11 -2 -8 C2 -12 10 -11 12 -5 C16 -4 17 2 12 4 Z';
</script>

<svg
  viewBox="0 0 280 280"
  class="pot-tgs-svg h-full w-full overflow-visible"
  style="
    --pot-boil-dur: {c.boilDuration}s;
    --pot-lid-lift: {c.lidLift}px;
    --pot-lid-tilt: {c.lidTilt}deg;
    --pot-squash: {c.potSquash};
    --pot-steam-dur: {c.steamDuration}s;
    --pot-ease: {c.easing};
    --pot-play: {c.paused ? 'paused' : 'running'};
  "
  role="img"
  aria-label="Генерируем рецепт"
>
  <defs>
    <!-- Мягкая тень на столе (только градиент, без filter blur) -->
    <radialGradient id="tableShadowGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.45" />
      <stop offset="65%" stop-color="#000000" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </radialGradient>

    <!-- 3D-градиент корпуса кастрюли (насыщенный глянцевый терракотово-рубиновый) -->
    <radialGradient id="potBodyGrad" cx="32%" cy="30%" r="78%">
      <stop offset="0%" stop-color="#FF8566" />
      <stop offset="28%" stop-color="#F05633" />
      <stop offset="68%" stop-color="#C83214" />
      <stop offset="100%" stop-color="#781705" />
    </radialGradient>

    <!-- Мягкий боковой рефлекс на корпусе -->
    <linearGradient id="potRimLight" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.18" />
      <stop offset="18%" stop-color="#FFFFFF" stop-opacity="0" />
      <stop offset="80%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#2A0500" stop-opacity="0.38" />
    </linearGradient>

    <!-- Градиент ручек-ушек -->
    <linearGradient id="handleGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FF7A59" />
      <stop offset="55%" stop-color="#D93B1A" />
      <stop offset="100%" stop-color="#781705" />
    </linearGradient>

    <!-- Эмалированный светлый бортик -->
    <linearGradient id="enamelRimGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#E5D6C5" />
      <stop offset="25%" stop-color="#FFFDF9" />
      <stop offset="75%" stop-color="#F2E6D8" />
      <stop offset="100%" stop-color="#C4B29E" />
    </linearGradient>

    <!-- Внутренняя стенка горловины -->
    <linearGradient id="innerWallGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#4A1207" />
      <stop offset="100%" stop-color="#8C2510" />
    </linearGradient>

    <!-- Кипящий золотистый бульон внутри -->
    <radialGradient id="brothGrad" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#FFF3B0" />
      <stop offset="55%" stop-color="#FFB732" />
      <stop offset="100%" stop-color="#E06D1A" />
    </radialGradient>

    <!-- Внешнее магическое свечение при открытии крышки -->
    <radialGradient id="magicGlowGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFD166" stop-opacity="0.75" />
      <stop offset="50%" stop-color="#FF7B33" stop-opacity="0.3" />
      <stop offset="100%" stop-color="#FF5A36" stop-opacity="0" />
    </radialGradient>

    <!-- 3D-градиент купола крышки -->
    <radialGradient id="lidDomeGrad" cx="35%" cy="28%" r="75%">
      <stop offset="0%" stop-color="#FF987D" />
      <stop offset="32%" stop-color="#F25937" />
      <stop offset="75%" stop-color="#C42E10" />
      <stop offset="100%" stop-color="#731604" />
    </radialGradient>

    <!-- Латунная золотая ручка крышки -->
    <radialGradient id="brassCapGrad" cx="35%" cy="30%" r="72%">
      <stop offset="0%" stop-color="#FFF6BA" />
      <stop offset="35%" stop-color="#F5C43D" />
      <stop offset="75%" stop-color="#C48B12" />
      <stop offset="100%" stop-color="#6E4703" />
    </radialGradient>

    <linearGradient id="brassStemGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#8F5E05" />
      <stop offset="35%" stop-color="#F5C43D" />
      <stop offset="100%" stop-color="#5E3B02" />
    </linearGradient>

    <!-- Градиент пушистого пара -->
    <radialGradient id="steamGrad" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />
      <stop offset="70%" stop-color="#F5EBE1" stop-opacity="0.75" />
      <stop offset="100%" stop-color="#E6D7C8" stop-opacity="0" />
    </radialGradient>

    <!-- Маска внутренней горловины, чтобы бульон и зелень были строго внутри кастрюли -->
    <clipPath id="potMouthClip">
      <ellipse cx="140" cy="126" rx="67" ry="14.5" />
    </clipPath>
  </defs>

  <!-- Мягкая тень на столе -->
  <ellipse cx="140" cy="238" rx="92" ry="16" fill="url(#tableShadowGrad)" class="pot-shadow" />

  <!-- ================= СЛОЙ 1: КОРПУС И КИПЯЩИЙ БУЛЬОН ================= -->
  <g class="pot-squash">
    <!-- Левая ручка-ушко -->
    <path
      d="M 70 148 L 51 148 C 38 148, 38 176, 51 176 L 70 176"
      fill="none"
      stroke="#591103"
      stroke-width="15"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path
      d="M 70 148 L 51 148 C 38 148, 38 176, 51 176 L 70 176"
      fill="none"
      stroke="url(#handleGrad)"
      stroke-width="9.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <!-- Блик на левой ручке -->
    <path
      d="M 62 146 L 51 146 C 45 146, 43 151, 43 156"
      fill="none"
      stroke="rgba(255, 255, 255, 0.45)"
      stroke-width="2"
      stroke-linecap="round"
    />

    <!-- Правая ручка-ушко -->
    <path
      d="M 210 148 L 229 148 C 242 148, 242 176, 229 176 L 210 176"
      fill="none"
      stroke="#591103"
      stroke-width="15"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <path
      d="M 210 148 L 229 148 C 242 148, 242 176, 229 176 L 210 176"
      fill="none"
      stroke="url(#handleGrad)"
      stroke-width="9.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <!-- Блик на правой ручке -->
    <path
      d="M 218 146 L 229 146 C 234 146, 236 150, 236 154"
      fill="none"
      stroke="rgba(255, 255, 255, 0.3)"
      stroke-width="1.8"
      stroke-linecap="round"
    />

    <!-- Основная чаша кастрюли -->
    <path
      d="M 68 126 L 68 184 C 68 216, 98 232, 140 232 C 182 232, 212 216, 212 184 L 212 126 Z"
      fill="url(#potBodyGrad)"
    />
    <!-- Мягкое боковое затенение поверх чаши -->
    <path
      d="M 68 126 L 68 184 C 68 216, 98 232, 140 232 C 182 232, 212 216, 212 184 L 212 126 Z"
      fill="url(#potRimLight)"
      stroke="#591103"
      stroke-width="2.8"
      stroke-linejoin="round"
    />

    <!-- Фирменный глянцевый блик-капсула на боку (в стиле Telegram Gifts) -->
    <path
      d="M 83 152 L 83 186 C 83 193, 86 199, 91 204"
      fill="none"
      stroke="rgba(255, 255, 255, 0.52)"
      stroke-width="5.5"
      stroke-linecap="round"
    />
    <circle cx="97" cy="211" r="2.8" fill="rgba(255, 255, 255, 0.52)" />

    <!-- Декоративная рельефная полоска в нижней части кокотницы -->
    <path
      d="M 71 192 C 78 208, 105 216, 140 216 C 175 216, 202 208, 209 192"
      fill="none"
      stroke="rgba(89, 17, 3, 0.35)"
      stroke-width="2"
      stroke-linecap="round"
    />

    <!-- Эмалированный ободок горловины кастрюли -->
    <ellipse
      cx="140"
      cy="126"
      rx="74"
      ry="18"
      fill="url(#enamelRimGrad)"
      stroke="#591103"
      stroke-width="2.5"
    />

    <!-- Внутренняя полость кастрюли (видна, когда крышка подпрыгивает) -->
    <ellipse cx="140" cy="126" rx="67" ry="14.5" fill="url(#innerWallGrad)" />

    <!-- Кипящий бульон внутри горловины -->
    <g clip-path="url(#potMouthClip)">
      <ellipse cx="140" cy="129" rx="65" ry="13.5" fill="url(#brothGrad)" />

      <!-- Плавающий листик базилика и кусочек овоща в бульоне -->
      <ellipse cx="118" cy="127" rx="7" ry="3.2" fill="#3B9E52" transform="rotate(-12 118 127)" />
      <ellipse cx="160" cy="128" rx="6" ry="3" fill="#FF6B35" transform="rotate(15 160 128)" />

      <!-- Пузырьки кипения на поверхности бульона -->
      {#if c.showBubbles}
        {#each BROTH_BUBBLES as b, i (i)}
          <circle
            cx={b.cx}
            cy={b.cy}
            r={b.r}
            fill="#FFF9D6"
            stroke="#F59E0B"
            stroke-width="1.5"
            class="broth-bubble"
            style="animation-delay: -{b.delay}s"
          />
        {/each}
      {/if}
    </g>

    <!-- Тёплое свечение из горловины при открытии крышки -->
    {#if c.showGlow}
      <ellipse cx="140" cy="122" rx="76" ry="24" fill="url(#magicGlowGrad)" class="soup-glow" />
    {/if}

    <!-- ================= СЛОЙ 2: ПАР И ПАСХАЛКА (ВЫЛЕТАЮТ ИЗ-ПОД КРЫШКИ) ================= -->
    {#if c.showSteam}
      <g>
        {#each STEAM_PUFFS as puff, i (i)}
          <g transform="translate({puff.x} {puff.y})">
            <path
              d={CLOUD_PATH}
              fill="url(#steamGrad)"
              stroke="rgba(255, 255, 255, 0.85)"
              stroke-width="1.2"
              class="steam-cloud"
              style="animation-delay: -{puff.delay}s; --s-dx: {puff.dx}px; --s-scale: {puff.scale};"
            />
          </g>
        {/each}
      </g>
    {/if}

    <!-- ПАСХАЛКА: ИИ-звёздочки (выстреливают из кастрюли каждый 3-й цикл кипения) -->
    <g transform="translate(106 120)">
      <g class="ai-spark" style="--spark-dx: -38px; --spark-dy: -56px; animation-delay: 0s;">
        <path d={SPARK_PATH} fill="#FFD166" stroke="#7A4B00" stroke-width="1.4" stroke-linejoin="round" />
        <circle r="2.2" fill="#FFFFFF" />
      </g>
    </g>
    <g transform="translate(174 120)">
      <g class="ai-spark" style="--spark-dx: 40px; --spark-dy: -52px; animation-delay: 0.14s;">
        <path d={SPARK_PATH} fill="#5CE1E6" stroke="#0B5563" stroke-width="1.4" stroke-linejoin="round" />
        <circle r="2.2" fill="#FFFFFF" />
      </g>
    </g>
  </g>

  <!-- ================= СЛОЙ 3: ПРЫГАЮЩАЯ КРЫШКА (С ОБЪЁМНОЙ КРОМКОЙ И ПРИКРУЧЕННОЙ РУЧКОЙ) ================= -->
  <g class="pot-lid">
    <!-- Нижний эмалированный ободок крышки (огибает кастрюлю по дуге!) -->
    <path
      d="M 63 122 C 63 135, 97 143, 140 143 C 183 143, 217 135, 217 122 C 217 116, 183 112, 140 112 C 97 112, 63 116, 63 122 Z"
      fill="url(#enamelRimGrad)"
      stroke="#591103"
      stroke-width="2.5"
    />

    <!-- Купол крышки: вершина ровно в (140, 84), низ изогнут по дуге (65,120 -> 140,138 -> 215,120) -->
    <path
      d="M 65 120 C 65 95, 98 84, 140 84 C 182 84, 215 95, 215 120 C 215 131, 182 138, 140 138 C 98 138, 65 131, 65 120 Z"
      fill="url(#lidDomeGrad)"
      stroke="#591103"
      stroke-width="2.8"
      stroke-linejoin="round"
    />

    <!-- Рельефная ступенька на куполе крышки (как у чугунных кокотниц Le Creuset) -->
    <path
      d="M 78 116 C 88 124, 112 128, 140 128 C 168 128, 192 124, 202 116"
      fill="none"
      stroke="rgba(89, 17, 3, 0.35)"
      stroke-width="2"
      stroke-linecap="round"
    />

    <!-- Аккуратный глянцевый блик вдоль левого ската крышки (строго внутри контура) -->
    <path
      d="M 79 113 C 83 99, 103 91, 127 89"
      fill="none"
      stroke="rgba(255, 255, 255, 0.55)"
      stroke-width="4.5"
      stroke-linecap="round"
    />

    <!-- Латунная ручка: плотно посажена прямо на вершину купола (140, 84)! -->
    <!-- Контактная тень под ножкой ручки на самой крышке -->
    <ellipse cx="140" cy="86" rx="15" ry="4" fill="rgba(89, 17, 3, 0.45)" />

    <!-- Металлическая ножка ручки (утоплена в купол на y=86) -->
    <path
      d="M 131 85 L 131 76 L 149 76 L 149 85 C 149 87.5, 131 87.5, 131 85 Z"
      fill="url(#brassStemGrad)"
      stroke="#591103"
      stroke-width="2.2"
      stroke-linejoin="round"
    />

    <!-- Шляпка золотой ручки (на y=73, прямо на ножке) -->
    <ellipse
      cx="140"
      cy="73"
      rx="19"
      ry="7.5"
      fill="url(#brassCapGrad)"
      stroke="#591103"
      stroke-width="2.4"
    />

    <!-- Глянцевый блик на золотой шляпке -->
    <path
      d="M 128 71 C 131 68.5, 137 67.5, 143 68"
      fill="none"
      stroke="rgba(255, 255, 255, 0.75)"
      stroke-width="2.5"
      stroke-linecap="round"
    />
  </g>
</svg>

<style>
  .pot-tgs-svg * {
    animation-play-state: var(--pot-play, running);
    transform-box: view-box;
  }

  /* Упругое дыхание кастрюли от кипения */
  .pot-squash {
    transform-origin: 140px 232px;
    animation: pot-squash-anim calc(var(--pot-boil-dur) * 0.5) ease-in-out infinite alternate;
  }

  /* Пульсация тени на столе */
  .pot-shadow {
    transform-origin: 140px 238px;
    animation: shadow-pulse calc(var(--pot-boil-dur) * 0.5) ease-in-out infinite alternate;
  }

  /* Прыжки и переваливание крышки с края на край */
  .pot-lid {
    transform-origin: 140px 124px;
    animation: lid-jump var(--pot-boil-dur) var(--pot-ease) infinite;
  }

  /* Вспышка света изнутри в момент поднятия крышки */
  .soup-glow {
    transform-origin: 140px 122px;
    animation: glow-flash var(--pot-boil-dur) var(--pot-ease) infinite;
  }

  /* Пузырьки в бульоне */
  .broth-bubble {
    transform-box: fill-box;
    transform-origin: center;
    animation: broth-pop calc(var(--pot-boil-dur) * 0.65) ease-in-out infinite;
  }

  /* Фигурные облачка пара */
  .steam-cloud {
    transform-box: fill-box;
    transform-origin: center;
    animation: steam-rise var(--pot-steam-dur) cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }

  /* Пасхалка: ИИ-искры вылетают каждый 3-й цикл */
  .ai-spark {
    transform-box: fill-box;
    transform-origin: center;
    animation: spark-shoot calc(var(--pot-boil-dur) * 3) cubic-bezier(0.16, 1, 0.3, 1) infinite;
    opacity: 0;
  }

  @keyframes pot-squash-anim {
    0% {
      transform: scale(1, 1);
    }
    100% {
      transform: scale(calc(1 + var(--pot-squash)), calc(1 - var(--pot-squash)));
    }
  }

  @keyframes shadow-pulse {
    0% {
      transform: scaleX(1);
      opacity: 0.85;
    }
    100% {
      transform: scaleX(calc(1 + var(--pot-squash) * 1.4));
      opacity: 1;
    }
  }

  @keyframes lid-jump {
    0%, 100% {
      transform: translateY(0) rotate(0deg);
    }
    18% {
      transform: translateY(calc(var(--pot-lid-lift) * -1)) rotate(calc(var(--pot-lid-tilt) * -1));
    }
    34% {
      transform: translateY(1px) rotate(calc(var(--pot-lid-tilt) * 0.35));
    }
    52% {
      transform: translateY(calc(var(--pot-lid-lift) * -0.75)) rotate(var(--pot-lid-tilt));
    }
    68% {
      transform: translateY(1px) rotate(calc(var(--pot-lid-tilt) * -0.2));
    }
    82% {
      transform: translateY(0) rotate(0deg);
    }
  }

  @keyframes glow-flash {
    0%, 80%, 100% {
      opacity: 0.15;
      transform: scale(0.92);
    }
    18%, 52% {
      opacity: 1;
      transform: scale(1.06);
    }
  }

  @keyframes broth-pop {
    0% {
      opacity: 0;
      transform: scale(0.4);
    }
    50% {
      opacity: 1;
      transform: scale(1.15);
    }
    100% {
      opacity: 0;
      transform: scale(1.4);
    }
  }

  @keyframes steam-rise {
    0% {
      opacity: 0;
      transform: translate(0, 4px) scale(0.45);
    }
    22% {
      opacity: 0.92;
    }
    100% {
      opacity: 0;
      transform: translate(var(--s-dx), -62px) scale(var(--s-scale));
    }
  }

  @keyframes spark-shoot {
    0%, 78%, 100% {
      opacity: 0;
      transform: translate(0, 4px) scale(0) rotate(0deg);
    }
    6% {
      opacity: 1;
      transform: translate(calc(var(--spark-dx) * 0.55), calc(var(--spark-dy) * 0.55)) scale(1.15) rotate(45deg);
    }
    18% {
      opacity: 0;
      transform: translate(var(--spark-dx), var(--spark-dy)) scale(0.15) rotate(135deg);
    }
  }
</style>