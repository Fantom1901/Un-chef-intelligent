<script lang="ts">
  import ArrowLeft from 'lucide-svelte/icons/arrow-left';
  import Sparkles from 'lucide-svelte/icons/sparkles';
  import Screen from '$lib/components/layout/Screen.svelte';
  import FloatingDock from '$lib/components/layout/FloatingDock.svelte';
  import CategoryChips from './CategoryChips.svelte';
  import Button from '$lib/components/ui/Button.svelte';
  import { ingredients } from '$lib/state/ingredients.svelte';
  import { navigation } from '$lib/state/navigation.svelte';
  import { impactFeedback } from '$lib/utils/haptics';
  import { tapPulse } from '$lib/actions/tapPulse';
  import { DEFAULT_EMOJI, EMOJI_GROUPS, guessEmoji } from '$lib/utils/product-emojis';

  /** Единый стиль текстовых полей — как в SettingsView. */
  const inputClass =
    'border-border-subtle bg-bg-card text-text-primary placeholder:text-text-muted focus:border-accent-border h-12 w-full rounded-2xl border px-4 text-base outline-none transition-colors';

  let name = $state('');
  let emoji = $state(DEFAULT_EMOJI);
  /** Пользователь выбрал/ввёл иконку вручную — авто-подбор по названию отключён. */
  let emojiTouched = $state(false);
  /** Свободный ввод эмодзи с клавиатуры. */
  let customEmoji = $state('');
  let activeGroup = $state(EMOJI_GROUPS[0].id);
  let saving = $state(false);

  const valid = $derived(name.trim().length > 0);

  /** Регулярка «эмодзи-символ» — для валидации свободного ввода. */
  const EMOJI_RE = /\p{Extended_Pictographic}/u;

  const group = $derived(EMOJI_GROUPS.find((g) => g.id === activeGroup) ?? EMOJI_GROUPS[0]);

  /** Авто-подбор иконки по названию, пока пользователь не выбрал её вручную. */
  $effect(() => {
    if (emojiTouched) return;
    const guess = guessEmoji(name);
    if (guess) emoji = guess;
  });

  function pick(next: string) {
    emoji = next;
    emojiTouched = true;
    impactFeedback('light');
  }

  function onCustomInput(value: string) {
    customEmoji = value;
    const match = value.match(EMOJI_RE);
    if (match) pick(match[0]);
  }

  function resetEmoji() {
    emojiTouched = false;
    customEmoji = '';
    emoji = guessEmoji(name) ?? DEFAULT_EMOJI;
    impactFeedback('light');
  }

  async function submit() {
    if (!valid || saving) return;
    saving = true;
    await ingredients.addCustom(name.trim(), emoji);
    impactFeedback('success');
    saving = false;
    navigation.pop();
  }
</script>

<Screen title="Новый продукт" subtitle="Выберите иконку и дайте название">
  <form
    id="add-product-form"
    class="flex flex-col gap-5"
    onsubmit={(event) => {
      event.preventDefault();
      void submit();
    }}
  >
    <!-- Превью карточки продукта с крупной иконкой -->
    <div class="border-border-subtle bg-bg-surface rounded-card flex items-center gap-4 border p-4">
      <span
        class="border-accent-border bg-accent-tint flex size-16 shrink-0 items-center justify-center rounded-2xl border-[1.5px] text-[38px] leading-none"
        aria-hidden="true"
      >
        {emoji}
      </span>
      <div class="min-w-0">
        <p class="text-text-muted text-[11px] font-bold tracking-wider uppercase">Превью</p>
        <p class="text-text-primary truncate text-lg font-semibold">
          {name.trim() || 'Название продукта'}
        </p>
      </div>
    </div>

    <!-- Название -->
    <label class="text-text-secondary flex flex-col gap-1.5 text-xs font-semibold">
      Название
      <input
        type="text"
        bind:value={name}
        placeholder="Например: брокколи"
        enterkeyhint="done"
        autocapitalize="sentences"
        spellcheck="false"
        class={inputClass}
      />
    </label>

    <!-- Свой эмодзи с клавиатуры -->
    <div class="text-text-secondary flex flex-col gap-2 text-xs font-semibold">
      Свой эмодзи
      <div class="flex gap-2">
        <input
          type="text"
          value={customEmoji}
          maxlength="4"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="Вставьте или введите эмодзи…"
          class="{inputClass} min-w-0 flex-1"
          oninput={(event) => onCustomInput(event.currentTarget.value)}
        />
        <button
          type="button"
          class="border-border-subtle bg-bg-card text-text-secondary ease-spring flex h-12 shrink-0 items-center gap-1.5 rounded-2xl border px-4 text-[13px] font-semibold transition-colors"
          use:tapPulse
          onclick={resetEmoji}
        >
          <Sparkles size={16} />
          Авто
        </button>
      </div>
    </div>

    <!-- Категории иконок — общий компонент пилюль с главного экрана -->
    <div class="text-text-secondary flex flex-col gap-2 text-xs font-semibold">
      Иконка
      <CategoryChips items={EMOJI_GROUPS} active={activeGroup} onSelect={(id) => (activeGroup = id)} />

      <!-- Сетка эмодзи активной категории -->
      <div class="animate-fade-in grid grid-cols-7 gap-1.5 sm:grid-cols-9">
        {#each group.emojis as item (item)}
          <button
            type="button"
            class="ease-spring flex aspect-square items-center justify-center rounded-xl border text-[22px] transition-[background-color,border-color] duration-200
              {emoji === item
              ? 'border-accent-border bg-accent-tint'
              : 'border-border-subtle bg-bg-card'}"
            aria-pressed={emoji === item}
            use:tapPulse
            onclick={() => pick(item)}
          >
            {item}
          </button>
        {/each}
      </div>
    </div>
  </form>

  {#snippet dock()}
    <FloatingDock context="Новый продукт">
      <Button variant="secondary" class="shrink-0" onclick={() => navigation.pop()}>
        <ArrowLeft size={18} />
        Назад
      </Button>
      <Button
        type="submit"
        form="add-product-form"
        class="min-w-0 flex-1"
        disabled={!valid || saving}
      >
        {saving ? 'Сохраняю…' : 'Добавить'}
      </Button>
    </FloatingDock>
  {/snippet}
</Screen>
