<script setup lang="ts">
import type { ContextMenuPosition } from "../composables/useContextMenu";

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: string;
  disabled?: boolean;
  danger?: boolean;
  children?: ContextMenuItem[];
}

defineProps<{
  open: boolean;
  position: ContextMenuPosition;
  items: ContextMenuItem[];
}>();

const emit = defineEmits<{
  select: [id: string];
  close: [];
}>();
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      data-context-menu
      class="fixed inset-0 z-[180]"
      @contextmenu.prevent="emit('close')"
    >
      <div
        class="absolute min-w-[200px] rounded-2xl border p-1.5 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-blur-2xl transition-colors duration-500 bg-slate-950/95 border-white/10 dark:bg-slate-950/95 dark:border-white/10 light:bg-[rgba(247,250,255,0.96)] light:border-[rgba(255,255,255,0.85)] light:[box-shadow:var(--light-shadow-panel)]"
        :style="{ left: `${position.x}px`, top: `${position.y}px` }"
        @pointerdown.stop
      >
        <template v-for="item in items" :key="item.id">
          <div
            v-if="item.id === 'separator'"
            class="my-1 h-px bg-white/8 dark:bg-white/8 light:bg-slate-200"
          />

          <div v-else-if="item.children?.length" class="group relative">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 text-white/80 hover:bg-white/8 disabled:opacity-40 dark:text-white/80 dark:hover:bg-white/8 light:text-slate-700 light:hover:bg-[rgba(109,141,196,0.08)]"
              :disabled="item.disabled"
            >
              <span class="flex items-center gap-2">
                <span v-if="item.icon" :class="[item.icon, 'h-4 w-4']" aria-hidden="true" />
                <span>{{ item.label }}</span>
              </span>
              <span class="text-white/35 dark:text-white/35 light:text-slate-400">›</span>
            </button>

            <div
              class="invisible absolute left-full top-0 ml-1 min-w-[180px] rounded-2xl border p-1.5 opacity-0 shadow-[0_16px_48px_rgba(0,0,0,0.45)] backdrop-blur-2xl transition-all duration-150 group-hover:visible group-hover:opacity-100 bg-slate-950/95 border-white/10 dark:bg-slate-950/95 dark:border-white/10 light:bg-[rgba(247,250,255,0.96)] light:border-[rgba(255,255,255,0.85)]"
            >
              <button
                v-for="child in item.children"
                :key="child.id"
                type="button"
                class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 text-white/80 hover:bg-white/8 disabled:opacity-40 dark:text-white/80 dark:hover:bg-white/8 light:text-slate-700 light:hover:bg-[rgba(109,141,196,0.08)]"
                :disabled="child.disabled"
                @click="emit('select', child.id)"
              >
                <span v-if="child.icon" :class="[child.icon, 'h-4 w-4']" aria-hidden="true" />
                <span>{{ child.label }}</span>
              </button>
            </div>
          </div>

          <button
            v-else
            type="button"
            class="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 disabled:opacity-40"
            :class="
              item.danger
                ? 'text-rose-300 hover:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/10 light:text-rose-600 light:hover:bg-rose-50'
                : 'text-white/80 hover:bg-white/8 dark:text-white/80 dark:hover:bg-white/8 light:text-slate-700 light:hover:bg-[rgba(109,141,196,0.08)]'
            "
            :disabled="item.disabled"
            @click="emit('select', item.id)"
          >
            <span v-if="item.icon" :class="[item.icon, 'h-4 w-4']" aria-hidden="true" />
            <span>{{ item.label }}</span>
          </button>
        </template>
      </div>
    </div>
  </Teleport>
</template>
