<script lang="ts">
  import Check from 'lucide-svelte/icons/check';
  import Lightbulb from 'lucide-svelte/icons/lightbulb';
  import type { RecipeResponse } from '$lib/types/recipe';
  import { impactFeedback } from '$lib/utils/haptics';
  import { tapPulse } from '$lib/actions/tapPulse';

  let { recipe }: { recipe: RecipeResponse } = $props();

  /** Отмеченные в процессе подготовки (mise en place) продукты. */
  let checkedIngredients = $state<Record<string, boolean>>({});

  function toggleIngredient(key: string) {
    checkedIngredients = { ...checkedIngredients, [key]: !checkedIngredients[key] };
    impactFeedback('light');
  }
</script>

<!-- На планшетах и десктопе — двухколоночная кулинарная вёрстка. -->
<article class="select-allow grid grid-cols-1 gap-8 lg:grid-cols-[340px_1fr]">
  <!-- Левая колонка: ингредиенты и совет шефа -->
  <div class="flex flex-col gap-6">
    <section>
      <h2 class="text-text-muted mb-3 text-[12px] font-bold tracking-wider uppercase">
        Ваши продукты
      </h2>

      <div class="flex flex-col gap-2">
        {#each recipe.usedIngredients as item (item)}
          {@const key = `used:${item}`}
          <button
            type="button"
            class="border-border-subtle bg-bg-card ease-smooth flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-opacity duration-200 {checkedIngredients[
              key
            ]
              ? 'opacity-55'
              : ''}"
            aria-pressed={checkedIngredients[key] ?? false}
            use:tapPulse
            onclick={() => toggleIngredient(key)}
          >
            <span
              class="flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200 {checkedIngredients[
                key
              ]
                ? 'border-fresh-badge bg-fresh-badge text-white'
                : 'border-border-subtle text-transparent'}"
            >
              <Check size={13} strokeWidth={3} />
            </span>
            <span class="text-text-primary min-w-0 flex-1 text-[15px] font-medium">{item}</span>
          </button>
        {/each}
      </div>

      {#if recipe.missingIngredients.length > 0}
        <h3 class="text-text-muted mt-5 mb-2 text-[12px] font-bold tracking-wider uppercase">
          Также понадобится
        </h3>
        <div class="flex flex-wrap gap-2">
          {#each recipe.missingIngredients as item (item)}
            <span
              class="bg-bg-surface text-text-secondary rounded-xl px-3.5 py-2 text-sm font-medium"
            >
              {item}
            </span>
          {/each}
        </div>
      {/if}
    </section>

    {#if recipe.chefTip}
      <aside class="bg-accent-tint flex gap-3 rounded-2xl p-4">
        <Lightbulb size={20} class="text-accent-primary mt-0.5 shrink-0" />
        <p class="text-text-primary text-[15px] leading-relaxed">
          <span class="font-semibold">Совет шефа:{' '}</span>{recipe.chefTip}
        </p>
      </aside>
    {/if}
  </div>

  <!-- Правая колонка: крупная «шпаргалка» по подготовке к готовке -->
  <section class="flex flex-col gap-3">
    <h2 class="text-text-muted text-[12px] font-bold tracking-wider uppercase">Подготовка</h2>
    <p class="text-text-secondary text-[15px] leading-relaxed">
      Достаньте продукты из списка «Ваши продукты» и отметьте их галочками, чтобы ничего не забыть.
      Подготовьте посуду и инвентарь, а затем нажмите «Начать готовить» — рецепт откроется по шагам
      с таймерами.
    </p>
  </section>
</article>
