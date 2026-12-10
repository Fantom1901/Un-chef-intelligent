<script lang="ts">
  import type { Snippet } from 'svelte';

  let { children }: { children: Snippet } = $props();
</script>

<!--
  Полноэкранный каркас приложения. Safe-area НЕ добавляется здесь:
  отступы под системные панели применяются точечно внутри вьюх
  (`pt-safe`, `pb-safe`, `px-gutter`), чтобы фоновые слои могли
  заливать экран целиком (включая зоны вырезов).
-->
<div class="h-app bg-bg-canvas text-text-primary relative overflow-hidden">
  {@render children()}
</div>
