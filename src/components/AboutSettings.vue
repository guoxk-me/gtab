<script setup lang="ts">
import Copy from '~icons/lucide/copy';
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { usePlatform } from '@/platform';
import { useFeedback } from '@/stores/feedback';
const platform = usePlatform(),
  feedback = useFeedback(),
  { t } = useI18n(),
  manual = ref('');
// AI modified: keep the shortcut reference in the on-demand settings panel.
const shortcuts = {
  shortcutSearch: ['/', 'Ctrl/⌘ + K'],
  shortcutNewTab: ['Ctrl/⌘ + Enter'],
  shortcutPages: ['1–9', '[', ']'],
  shortcutAddLink: ['N'],
  shortcutTheme: ['T'],
  shortcutEdit: ['E'],
  shortcutSettings: [','],
  shortcutEscape: ['Esc'],
} as const;
async function copy() {
  const version = 'gtab ' + platform.runtime.version + ' · ' + navigator.userAgent;
  try {
    await navigator.clipboard.writeText(version);
    feedback.notify(t('ui.copied'));
  } catch {
    manual.value = version;
    feedback.notify(t('ui.copyFailed'), { error: true });
  }
}
// AI modified: keep version information selectable when clipboard access is unavailable.
</script>
<template>
  <div class="section-card">
    <div class="version">
      <b aria-hidden="true">g</b><strong>gtab</strong
      ><small>{{
        platform.runtime.version ? 'v' + platform.runtime.version : t('ui.noVersion')
      }}</small>
    </div>
    <p>{{ t('app.tagline') }}</p>
  </div>
  <section class="section-card">
    <h3>{{ t('ui.privacyTitle') }}</h3>
    <p>{{ t('privacy.localOnly') }}</p>
    <p>{{ t('ui.bookmarkPrivacy') }}</p>
  </section>
  <button class="btn btn-secondary" :disabled="!platform.runtime.version" @click="copy">
    <Copy aria-hidden="true" />{{ t('ui.copy') }}
  </button>
  <p v-if="manual">{{ manual }}</p>
  <section class="section-card">
    <h3>{{ t('ui.shortcutsTitle') }}</h3>
    <dl class="shortcuts">
      <div v-for="(keys, action) in shortcuts" :key="action">
        <dt>{{ t('ui.' + action) }}</dt>
        <dd>
          <kbd v-for="key in keys" :key="key">{{ key }}</kbd>
        </dd>
      </div>
    </dl>
  </section>
</template>
<style scoped>
.shortcuts {
  display: grid;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.8rem;
}
.shortcuts div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}
.shortcuts dd {
  display: flex;
  gap: 0.25rem;
  margin: 0;
}
kbd {
  padding: 0.1rem 0.35rem;
  white-space: nowrap;
  border: 1px solid var(--gtab-border-strong);
  border-radius: 5px;
  background: var(--gtab-surface);
}
.version {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.version b {
  background: #7143bc;
  color: white;
  font-size: 1.4rem;
  line-height: 1;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
}
.version small {
  border-radius: 99px;
  background: var(--gtab-accent-soft);
  color: var(--gtab-accent);
  padding: 0.15rem 0.5rem;
}
</style>
