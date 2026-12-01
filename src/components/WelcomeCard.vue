<script setup lang="ts">
import { useI18n } from 'vue-i18n';
defineEmits<{ choose: [action: 'import' | 'link' | 'skip'] }>();
const { t } = useI18n();
// AI modified: a non-modal welcome lets visitors use the homepage on their first visit.
</script>
<template>
  <aside class="welcome glass">
    <div class="welcome-orbit" aria-hidden="true"><span></span></div>
    <div class="welcome-body">
      <h2>{{ t('ui.welcome') }}</h2>
      <p>{{ t('ui.welcomeHint') }}</p>

      <div class="actions">
        <button class="btn btn-primary" @click="$emit('choose', 'import')">
          {{ t('ui.import') }}
        </button>
        <button class="btn btn-secondary" @click="$emit('choose', 'link')">
          {{ t('ui.firstLink') }}
        </button>
        <button class="btn btn-ghost" @click="$emit('choose', 'skip')">{{ t('ui.skip') }}</button>
      </div>
    </div>
  </aside>
</template>
<style scoped>
.welcome {
  position: relative;
  overflow: hidden;
  width: min(100%, 33rem);
  border-radius: 18px;
  display: flex;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.05rem 1.25rem;
  /* AI modified: keep the sheen constant while the glass color blends with the sky. */
  background: linear-gradient(120deg, #ffffff12, transparent 72%) var(--gtab-surface);
  text-align: left;
}
.welcome h2 {
  font-size: 1rem;
  letter-spacing: -0.03em;
}
.welcome p {
  margin: 0.19rem 0 0;
  font-size: 0.82rem;
  color: var(--gtab-text-muted);
}
.welcome .btn {
  font-size: 0.76rem;
  padding: 0.46rem 0.7rem;
}
.welcome .actions {
  gap: 0.35rem;
}
.welcome-orbit {
  position: relative;
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 13px;
  background: linear-gradient(140deg, #b69ff0, #6a47ad);
  box-shadow: inset 0 1px 0 #fff7;
  display: grid;
  place-items: center;
  margin-top: 0.2rem;
}
.welcome-orbit span {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: linear-gradient(140deg, #fff, #d7c3fb 65%, #9277bf);
}
.welcome-orbit::after {
  content: '';
  position: absolute;
  width: 30px;
  height: 10px;
  border: 1px solid #f1e8ff;
  border-radius: 50%;
  transform: rotate(-30deg);
}
@media (max-width: 460px) {
  .welcome {
    gap: 0.7rem;
    padding: 0.9rem;
  }
  .welcome-orbit {
    width: 34px;
    height: 34px;
  }
  .welcome-body {
    min-width: 0;
  }
  .welcome .btn {
    padding: 0.43rem 0.55rem;
  }
}
</style>
