<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ExternalLink from '~icons/lucide/external-link';
import { matchLibraryLinks } from '@/domain/search';
import { websiteAddress } from '@/domain/url';
import { useWorkspace } from '@/stores/workspace';
import WebsiteIcon from './WebsiteIcon.vue';

const props = defineProps<{ query: string; hasSuggestions: boolean }>();
const emit = defineEmits<{ returnFocus: [] }>();
const store = useWorkspace();
const { t } = useI18n();
const matches = computed(() =>
  store.ready ? matchLibraryLinks(store.workspace.pages, props.query) : [],
);
const directUrl = computed(() => {
  const address = /^https?:\/\//i.test(props.query.trim()) && websiteAddress(props.query);
  return address ? new URL(address) : null;
});
function returnToInput(event: KeyboardEvent) {
  if (
    event.currentTarget instanceof HTMLElement &&
    event.target === event.currentTarget.querySelector('a')
  ) {
    event.preventDefault();
    emit('returnFocus');
  }
}
</script>
<template>
  <!-- AI modified: native links have their own navigation region so arrow keys still browse history. -->
  <nav
    v-if="directUrl || matches.length"
    class="quick-jumps"
    :class="{ divided: hasSuggestions }"
    :aria-label="t('ui.quickJump')"
    @keydown.shift.tab="returnToInput"
  >
    <a v-if="directUrl" :href="directUrl.href" class="jump-chip" :title="directUrl.href">
      <ExternalLink aria-hidden="true" /><span>{{ t('ui.visitUrl') }} · {{ directUrl.host }}</span>
    </a>
    <a v-for="hit in matches" :key="hit.link.id" :href="hit.link.url" class="jump-chip">
      <WebsiteIcon :link="hit.link" size="sm" /><span>{{ hit.link.name }}</span>
      <small v-if="hit.pageId !== store.workspace.pages.activePageId">{{ hit.pageName }}</small>
    </a>
  </nav>
  <span v-else-if="!hasSuggestions" class="muted">{{
    t(store.workspace.history.items.length ? 'ui.noMatches' : 'ui.noHistory')
  }}</span>
</template>
<style scoped>
.quick-jumps {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  padding: 0.2rem;
}
.divided {
  margin-bottom: 0.25rem;
  padding-bottom: 0.45rem;
  border-bottom: 1px solid var(--gtab-border);
}
.jump-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  max-width: 100%;
  min-height: 2rem;
  padding: 0.25rem 0.6rem;
  border-radius: 9px;
  text-decoration: none;
  background: var(--gtab-surface-muted);
}
.jump-chip:hover,
.jump-chip:focus-visible {
  background: var(--gtab-accent-soft);
  color: var(--gtab-accent);
}
.jump-chip > svg {
  width: 1rem;
  height: 1rem;
}
.jump-chip small {
  color: var(--gtab-text-muted);
}
.jump-chip > span,
.jump-chip small {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.muted {
  display: block;
  padding: 0.45rem 0.7rem;
}
</style>
