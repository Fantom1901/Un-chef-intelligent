<script lang="ts">
  import PizzaGiftLoader, { type PizzaAnimConfig } from '$lib/components/recipe/PizzaGiftLoader.svelte';
  import SimmeringPotLoader, { type PotAnimConfig } from '$lib/components/recipe/SimmeringPotLoader.svelte';
  import { tapPulse } from '$lib/actions/tapPulse';

  let activeLoader = $state<'pot' | 'pizza'>('pot');
  let replayKey = $state(0);
  let speedMultiplier = $state(1); // 1 = 1x, 2 = 0.5x, 4 = 0.25x
  let bgMode = $state<'dark' | 'light' | 'accent'>('dark');
  let showGrid = $state(false);
  let copied = $state(false);
  let paused = $state(false);

  // Зум и панорамирование
  let zoom = $state(1);
  let pan = $state({ x: 0, y: 0 });
  let isDragging = $state(false);
  let dragStart = { x: 0, y: 0 };

  // Параметры кастрюли
  let potRaw = $state<Omit<PotAnimConfig, 'paused'>>({
    boilDuration: 1.4,
    lidLift: 11,
    lidTilt: 5.5,
    potSquash: 0.03,
    steamDuration: 2.0,
    easing: 'cubic-bezier(0.22, 1.35, 0.36, 1)',
    showGlow: true,
    showSteam: true,
    showBubbles: true
  });

  // Параметры пиццы
  let pizzaRaw = $state<Omit<PizzaAnimConfig, 'paused'>>({
    floatDuration: 3.0,
    dropDuration: 0.65,
    dropStagger: 1.0,
    dropEasing: 'cubic-bezier(0.22, 1.35, 0.36, 1)',
    steamDuration: 2.2,
    sparkleDuration: 2.4,
    glossDuration: 3.2,
    showHalo: true,
    showSparkles: true,
    showToppings: true,
    showSteam: true,
    showGloss: true
  });
  const effectivePot = $derived<PotAnimConfig>({
    ...potRaw,
    paused,
    boilDuration: +(potRaw.boilDuration * speedMultiplier).toFixed(2),
    steamDuration: +(potRaw.steamDuration * speedMultiplier).toFixed(2)
  });

  const effectivePizza = $derived<PizzaAnimConfig>({
    ...pizzaRaw,
    paused,
    floatDuration: +(pizzaRaw.floatDuration * speedMultiplier).toFixed(2),
    dropDuration: +(pizzaRaw.dropDuration * speedMultiplier).toFixed(2),
    dropStagger: +(pizzaRaw.dropStagger * speedMultiplier).toFixed(2),
    steamDuration: +(pizzaRaw.steamDuration * speedMultiplier).toFixed(2),
    sparkleDuration: +(pizzaRaw.sparkleDuration * speedMultiplier).toFixed(2),
    glossDuration: +(pizzaRaw.glossDuration * speedMultiplier).toFixed(2)
  });

  const easingPresets = [
    { name: 'Smooth (без отскока)', val: 'cubic-bezier(0.2, 0.85, 0.3, 1)' },
    { name: 'Soft Spring', val: 'cubic-bezier(0.22, 1.25, 0.36, 1)' },
    { name: 'Juicy Bounce', val: 'cubic-bezier(0.22, 1.45, 0.36, 1)' },
    { name: 'Snappy Ease-Out', val: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  ];

  function replay() {
    paused = false;
    replayKey += 1;
  }

  function resetView() {
    zoom = 1;
    pan = { x: 0, y: 0 };
  }

  function changeZoom(delta: number) {
    zoom = +Math.min(4, Math.max(0.5, zoom + delta)).toFixed(2);
  }

  function handleWheel(e: WheelEvent) {
    e.preventDefault();
    changeZoom(e.deltaY < 0 ? 0.15 : -0.15);
  }

  function handlePointerDown(e: PointerEvent) {
    if ((e.target as HTMLElement).closest('button')) return;
    isDragging = true;
    dragStart = { x: e.clientX - pan.x, y: e.clientY - pan.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: PointerEvent) {
    if (!isDragging) return;
    pan = { x: e.clientX - dragStart.x, y: e.clientY - dragStart.y };
  }

  function handlePointerUp(e: PointerEvent) {
    if (!isDragging) return;
    isDragging = false;
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  }

  async function copyConfig() {
    const payload = activeLoader === 'pot' ? potRaw : pizzaRaw;
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>
<div class="flex h-full min-h-0 flex-col bg-[#141312] text-[#FAF7F2] font-sans select-none lg:flex-row">
  <!-- Сцена предпросмотра -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    onwheel={handleWheel}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerUp}
    class="relative flex min-h-[320px] flex-1 flex-col items-center justify-center overflow-hidden p-6 transition-colors duration-200
           {isDragging ? 'cursor-grabbing' : 'cursor-grab'}
           {bgMode === 'accent'
             ? 'bg-[#E05A3A] text-white'
             : bgMode === 'dark'
               ? 'bg-[#141312] text-[#FAF7F2]'
               : 'bg-[#F7F4EF] text-[#1C1917]'}"
  >
    <!-- Верхняя панель управления сценой -->
    <div class="absolute top-4 inset-x-4 z-20 flex flex-wrap items-center justify-between gap-2">
      <!-- Скорость и пауза -->
      <div class="flex items-center gap-1 rounded-xl bg-black/30 p-1 backdrop-blur-sm">
        <button
          class="rounded-lg px-2.5 py-1 text-xs font-semibold transition
                 {paused ? 'bg-amber-400 text-black' : 'text-white/85 hover:bg-white/10'}"
          use:tapPulse
          onclick={() => (paused = !paused)}
        >
          {paused ? '▶ Play' : '⏸ Pause'}
        </button>
        {#each [1, 2, 4] as mult}
          <button
            class="rounded-lg px-2.5 py-1 text-xs font-semibold transition
                   {speedMultiplier === mult && !paused
                     ? 'bg-white text-black'
                     : 'text-white/80 hover:bg-white/10'}"
            use:tapPulse
            onclick={() => {
              speedMultiplier = mult;
              replay();
            }}
          >
            {mult === 1 ? '1x' : mult === 2 ? '0.5x' : '0.25x'}
          </button>
        {/each}
      </div>

      <!-- Фон, сетка и Replay -->
      <div class="flex items-center gap-1.5">
        <div class="flex rounded-xl bg-black/30 p-1 backdrop-blur-sm text-xs">
          <button
            class="rounded-lg px-2.5 py-1 {bgMode === 'dark' ? 'bg-white text-black font-semibold' : 'text-white/80'}"
            use:tapPulse
            onclick={() => (bgMode = 'dark')}
          >
            Тёмный
          </button>
          <button
            class="rounded-lg px-2.5 py-1 {bgMode === 'light' ? 'bg-white text-black font-semibold' : 'text-white/80'}"
            use:tapPulse
            onclick={() => (bgMode = 'light')}
          >
            Светлый
          </button>
          <button
            class="rounded-lg px-2.5 py-1 {bgMode === 'accent' ? 'bg-white text-black font-semibold' : 'text-white/80'}"
            use:tapPulse
            onclick={() => (bgMode = 'accent')}
          >
            Терракота
          </button>
        </div>

        <button
          class="rounded-xl bg-black/30 px-3 py-2 text-xs font-medium text-white hover:bg-black/45"
          use:tapPulse
          onclick={() => (showGrid = !showGrid)}
        >
          {showGrid ? 'Сетка: ВКЛ' : 'Сетка'}
        </button>

        <button
          class="rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-black shadow-sm"
          use:tapPulse
          onclick={replay}
        >
          ↻ Replay
        </button>
      </div>
    </div>
    <!-- Направляющие центра -->
    {#if showGrid}
      <div class="pointer-events-none absolute inset-0 flex items-center justify-center opacity-30">
        <div class="h-full w-px bg-cyan-400"></div>
        <div class="absolute h-px w-full bg-cyan-400"></div>
        <div class="size-70 rounded-full border border-dashed border-cyan-400"></div>
      </div>
    {/if}

    <!-- Перетаскиваемый контейнер (только translate3d, БЕЗ scale и will-change!) -->
    <div
      class="flex flex-col items-center"
      style="transform: translate3d({pan.x}px, {pan.y}px, 0); transition: {isDragging ? 'none' : 'transform 0.12s ease-out'};"
    >
      <!-- Меняем реальные width/height SVG под текущий zoom -->
      <div
        class="pointer-events-none"
        style="width: {272 * zoom}px; height: {272 * zoom}px; transition: {isDragging ? 'none' : 'width 0.12s ease-out, height 0.12s ease-out'};"
      >
        {#key replayKey}
          {#if activeLoader === 'pot'}
            <SimmeringPotLoader config={effectivePot} />
          {:else}
            <PizzaGiftLoader config={effectivePizza} />
          {/if}
        {/key}
      </div>
      <p class="mt-4 text-sm font-medium opacity-75 pointer-events-none">
        {activeLoader === 'pot' ? 'Томим ингредиенты под крышкой...' : 'Подбираем идеальные сочетания...'}
      </p>
    </div>

    <!-- Нижняя панель зума -->
    <div class="absolute bottom-4 left-4 z-20 flex items-center gap-1 rounded-xl bg-black/35 p-1 backdrop-blur-sm text-xs text-white">
      <button
        class="rounded-lg px-2.5 py-1 font-bold hover:bg-white/15"
        use:tapPulse
        onclick={() => changeZoom(-0.25)}
      >
        −
      </button>
      <button
        class="min-w-[54px] rounded-lg px-2 py-1 font-mono font-semibold hover:bg-white/15"
        use:tapPulse
        onclick={resetView}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        class="rounded-lg px-2.5 py-1 font-bold hover:bg-white/15"
        use:tapPulse
        onclick={() => changeZoom(0.25)}
      >
        +
      </button>
      {#if zoom !== 1 || pan.x !== 0 || pan.y !== 0}
        <button
          class="ml-1 rounded-lg bg-white/15 px-2 py-1 text-[11px] hover:bg-white/25"
          use:tapPulse
          onclick={resetView}
        >
          Сброс
        </button>
      {/if}
    </div>
  </div>

  <!-- Боковая панель настроек -->
  <aside class="flex w-full flex-col overflow-y-auto border-t border-white/10 bg-[#1C1A18] p-5 max-h-[45dvh] lg:w-96 lg:border-t-0 lg:border-l lg:max-h-none">
    <div class="flex items-center justify-between border-b border-white/10 pb-3.5">
      <div>
        <h2 class="text-sm font-bold tracking-tight">Animation Studio</h2>
        <p class="text-[11px] text-[#A8A096]">Колёсико — зум · ЛКМ — двигать</p>
      </div>
    </div>

    <!-- Переключатель варианта анимации -->
    <div class="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/5 bg-[#141312] p-1">
      <button
        class="rounded-lg py-2 text-xs font-semibold transition
               {activeLoader === 'pot' ? 'bg-[#E05A3A] text-white' : 'text-[#A8A096] hover:text-white'}"
        use:tapPulse
        onclick={() => {
          activeLoader = 'pot';
          replay();
        }}
      >
        🍲 Кастрюля
      </button>
      <button
        class="rounded-lg py-2 text-xs font-semibold transition
               {activeLoader === 'pizza' ? 'bg-[#E05A3A] text-white' : 'text-[#A8A096] hover:text-white'}"
        use:tapPulse
        onclick={() => {
          activeLoader = 'pizza';
          replay();
        }}
      >
        🍕 Пицца
      </button>
    </div>
    {#if activeLoader === 'pot'}
      <!-- НАСТРОЙКИ КАСТРЮЛИ -->
      <div class="mt-4 space-y-5 text-xs">
        <div class="space-y-2">
          <span class="font-semibold uppercase tracking-wider text-[10px] text-[#A8A096]">Слои кастрюли</span>
          <div class="grid grid-cols-2 gap-1.5">
            {#each [
              { key: 'showSteam', label: 'Клубы пара' },
              { key: 'showGlow', label: 'Свет изнутри' },
              { key: 'showBubbles', label: 'Пузырьки' }
            ] as const as layer}
              <label class="flex cursor-pointer items-center justify-between rounded-lg border border-white/5 bg-[#23201E] px-3 py-2">
                <span>{layer.label}</span>
                <input type="checkbox" bind:checked={potRaw[layer.key]} class="accent-[#E05A3A]" />
              </label>
            {/each}
          </div>
        </div>

        <div class="space-y-3">
          <span class="font-semibold uppercase tracking-wider text-[10px] text-[#A8A096]">Физика кипения</span>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Ритм кипения (цикл)</span>
              <span class="font-mono text-[#E05A3A]">{potRaw.boilDuration}s</span>
            </div>
            <input type="range" min="0.6" max="3.0" step="0.1" bind:value={potRaw.boilDuration} class="w-full accent-[#E05A3A]" />
          </label>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Высота подброса крышки</span>
              <span class="font-mono text-[#E05A3A]">{potRaw.lidLift}px</span>
            </div>
            <input type="range" min="2" max="24" step="1" bind:value={potRaw.lidLift} class="w-full accent-[#E05A3A]" />
          </label>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Угол переваливания крышки</span>
              <span class="font-mono text-[#E05A3A]">{potRaw.lidTilt}°</span>
            </div>
            <input type="range" min="0" max="14" step="0.5" bind:value={potRaw.lidTilt} class="w-full accent-[#E05A3A]" />
          </label>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Упругость корпуса (Squash)</span>
              <span class="font-mono text-[#E05A3A]">{Math.round(potRaw.potSquash * 100)}%</span>
            </div>
            <input type="range" min="0" max="0.08" step="0.005" bind:value={potRaw.potSquash} class="w-full accent-[#E05A3A]" />
          </label>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Скорость пара</span>
              <span class="font-mono text-[#E05A3A]">{potRaw.steamDuration}s</span>
            </div>
            <input type="range" min="0.8" max="4.0" step="0.1" bind:value={potRaw.steamDuration} class="w-full accent-[#E05A3A]" />
          </label>

          <div class="space-y-1.5">
            <span>Кривая подброса (Easing)</span>
            <div class="grid grid-cols-2 gap-1.5">
              {#each easingPresets as p}
                <button
                  class="rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition
                         {potRaw.easing === p.val
                           ? 'border-[#E05A3A] bg-[#E05A3A]/15 text-white font-medium'
                           : 'border-white/10 bg-[#23201E] text-[#A8A096] hover:text-white'}"
                  use:tapPulse
                  onclick={() => (potRaw.easing = p.val)}
                >
                  {p.name}
                </button>
              {/each}
            </div>
          </div>
        </div>
      </div>
    {:else}
      <!-- НАСТРОЙКИ ПИЦЦЫ -->
      <div class="mt-4 space-y-5 text-xs">
        <div class="space-y-2">
          <span class="font-semibold uppercase tracking-wider text-[10px] text-[#A8A096]">Слои пиццы</span>
          <div class="grid grid-cols-2 gap-1.5">
            {#each [
              { key: 'showHalo', label: 'Аура (Halo)' },
              { key: 'showSparkles', label: 'Звёздочки' },
              { key: 'showToppings', label: 'Топпинги' },
              { key: 'showSteam', label: 'Пар' },
              { key: 'showGloss', label: 'Блик (Gloss)' }
            ] as const as layer}
              <label class="flex cursor-pointer items-center justify-between rounded-lg border border-white/5 bg-[#23201E] px-3 py-2">
                <span>{layer.label}</span>
                <input type="checkbox" bind:checked={pizzaRaw[layer.key]} onchange={replay} class="accent-[#E05A3A]" />
              </label>
            {/each}
          </div>
        </div>

        <div class="space-y-3">
          <span class="font-semibold uppercase tracking-wider text-[10px] text-[#A8A096]">Падение ингредиентов</span>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Длительность падения</span>
              <span class="font-mono text-[#E05A3A]">{pizzaRaw.dropDuration}s</span>
            </div>
            <input type="range" min="0.2" max="1.6" step="0.05" bind:value={pizzaRaw.dropDuration} onchange={replay} class="w-full accent-[#E05A3A]" />
          </label>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Множитель каскада</span>
              <span class="font-mono text-[#E05A3A]">{pizzaRaw.dropStagger}x</span>
            </div>
            <input type="range" min="0" max="2" step="0.1" bind:value={pizzaRaw.dropStagger} onchange={replay} class="w-full accent-[#E05A3A]" />
          </label>

          <label class="block space-y-1">
            <div class="flex justify-between">
              <span>Левитация пиццы</span>
              <span class="font-mono text-[#E05A3A]">{pizzaRaw.floatDuration}s</span>
            </div>
            <input type="range" min="1" max="6" step="0.2" bind:value={pizzaRaw.floatDuration} class="w-full accent-[#E05A3A]" />
          </label>
        </div>
      </div>
    {/if}

    <!-- Копирование результата -->
    <div class="mt-auto pt-5">
      <button
        class="w-full rounded-xl bg-[#E05A3A] py-2.5 text-xs font-bold text-white transition hover:bg-[#C94B2D]"
        use:tapPulse
        onclick={copyConfig}
      >
        {copied ? '✓ JSON скопирован!' : 'Скопировать параметры'}
      </button>
    </div>
  </aside>
</div>






