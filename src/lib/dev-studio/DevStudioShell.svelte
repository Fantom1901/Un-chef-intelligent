<script lang="ts">
  import { onMount } from 'svelte';
  import Eye from 'lucide-svelte/icons/eye';
  import EyeOff from 'lucide-svelte/icons/eye-off';
  import X from 'lucide-svelte/icons/x';
  import Sparkles from 'lucide-svelte/icons/sparkles';
  import AnimationLab from './panels/AnimationLab.svelte';
  import ScreenPreviewer from './panels/ScreenPreviewer.svelte';
  import { studio } from './studio.svelte';
  import { tapPulse } from '$lib/actions/tapPulse';

  onMount(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyD') {
        e.preventDefault();
        studio.toggle();
      } else if (e.key === 'Escape' && studio.isOpen) {
        if (studio.isCollapsed) studio.expand();
        else studio.close();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });
</script>

{#if !studio.isOpen}
  <!-- Скрыта, но остаётся смонтированной, чтобы ловить Ctrl+Shift+D -->
{:else if studio.isCollapsed}
  <!-- Свёрнутая пилюля-глаз: не перекрывает FloatingDock и хедеры приложения -->
  <button
    type="button"
    class="fixed bottom-4 right-4 z-[60] flex h-11 items-center gap-2 rounded-full border border-white/15 bg-[#1C1A18]/95 px-4 text-xs font-semibold text-white shadow-2xl backdrop-blur-md transition hover:bg-[#23201E]"
    title="Развернуть Dev Studio (Ctrl+Shift+D)"
    use:tapPulse
    onclick={() => studio.expand()}
  >
    <Eye size={16} class="text-[#E05A3A]" />
    Dev Studio
  </button>
{:else}
  <div class="fixed inset-0 z-50 flex flex-col bg-[#141312] font-sans text-[#FAF7F2] select-none">
    <header class="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
      <div class="flex items-center gap-3">
        <div class="flex items-center gap-2 text-sm font-bold tracking-tight">
          <Sparkles size={16} class="text-[#E05A3A]" />
          Dev Studio
        </div>
        <div class="flex rounded-xl border border-white/10 bg-[#1C1A18] p-1 text-xs">
          <button
            class="rounded-lg px-3 py-1.5 font-semibold transition
                   {studio.activeTab === 'animations' ? 'bg-[#E05A3A] text-white' : 'text-[#A8A096] hover:text-white'}"
            use:tapPulse
            onclick={() => studio.setTab('animations')}
          >
            Анимации
          </button>
          <button
            class="rounded-lg px-3 py-1.5 font-semibold transition
                   {studio.activeTab === 'screens' ? 'bg-[#E05A3A] text-white' : 'text-[#A8A096] hover:text-white'}"
            use:tapPulse
            onclick={() => studio.setTab('screens')}
          >
            Экраны
          </button>
        </div>
      </div>

      <div class="flex items-center gap-1.5">
        <span class="hidden text-[11px] text-[#6B645C] sm:inline">
          Ctrl+Shift+D — свернуть · Esc — закрыть
        </span>
        <button
          type="button"
          class="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#1C1A18] px-3 text-xs font-medium text-[#A8A096] transition hover:text-white"
          title="Свернуть в пилюлю (глаз)"
          use:tapPulse
          onclick={() => studio.collapse()}
        >
          <EyeOff size={15} />
          Свернуть
        </button>
        <button
          type="button"
          class="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#1C1A18] px-3 text-xs font-medium text-[#A8A096] transition hover:text-white"
          title="Закрыть студию"
          use:tapPulse
          onclick={() => studio.close()}
        >
          <X size={15} />
          Выход
        </button>
      </div>
    </header>

    <div class="min-h-0 flex-1">
      {#if studio.activeTab === 'animations'}
        <AnimationLab />
      {:else}
        <ScreenPreviewer />
      {/if}
    </div>
  </div>
{/if}

