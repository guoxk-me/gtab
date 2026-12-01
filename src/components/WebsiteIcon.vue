<script setup lang="ts">
import { computed } from 'vue';
import Github from '~icons/logos/github-icon';
import Google from '~icons/logos/google-icon';
import Notion from '~icons/logos/notion-icon';
import Youtube from '~icons/logos/youtube-icon';
import Figma from '~icons/logos/figma';
import type { Link } from '@/domain/model';
const props = defineProps<{ link: Link; size?: 'md' | 'sm' }>();
const brands: Record<string, typeof Github | undefined> = {
  'github.com': Github,
  'google.com': Google,
  'notion.so': Notion,
  'notion.com': Notion,
  'youtube.com': Youtube,
  'figma.com': Figma,
};
const host = computed(() => new URL(props.link.url).hostname.replace(/^www\./, ''));
const brand = computed(() => brands[host.value as keyof typeof brands]);
// AI modified: stable offline colors distinguish unbranded sites without sending their URLs anywhere.
const palettes = [
  ['#8460cc', '#5c3f99'],
  ['#6b67bf', '#48478d'],
  ['#ab578c', '#84456f'],
  ['#348487', '#286570'],
  ['#997134', '#785126'],
  ['#4774bd', '#394e95'],
  ['#8c619f', '#774879'],
  ['#5869a8', '#524080'],
  ['#96764e', '#7c5263'],
  ['#4e8080', '#556590'],
];
const gradient = computed(() => {
  const index = Array.from(host.value).reduce(
    (hash, char) => (hash * 31 + char.charCodeAt(0)) % palettes.length,
    0,
  );
  return 'linear-gradient(140deg,' + palettes[index]!.join(',') + ')';
});
</script>
<template>
  <span
    class="site-icon"
    :class="{ monochrome: brand === Github }"
    aria-hidden="true"
    :data-size="size ?? 'md'"
    :style="brand ? {} : { background: gradient, color: 'white' }"
  >
    <component :is="brand" v-if="brand" />
    <template v-else>{{ Array.from(link.name)[0]?.toUpperCase() }}</template>
  </span>
</template>
<style scoped>
.site-icon {
  display: inline-grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 15px;
  /* AI modified: keep the highlight while the underlying glass color interpolates. */
  background: linear-gradient(145deg, #ffffff13, transparent) var(--gtab-surface);
  border: 1px solid var(--gtab-border);
  box-shadow: var(--gtab-shadow-soft);
  font-weight: 650;
  font-size: 1.35rem;
}
.site-icon svg {
  width: 25px;
  height: 25px;
}
.site-icon[data-size='sm'] {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  box-shadow: none;
  font-size: 0.65rem;
}
.site-icon[data-size='sm'] svg {
  width: 12px;
  height: 12px;
}
.monochrome svg {
  transition: filter 0.45s var(--gtab-ease);
}
:root[data-theme='dark'] .monochrome svg {
  filter: brightness(0) invert(0.94);
}
</style>
