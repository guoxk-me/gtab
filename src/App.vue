<script setup lang="ts">
import { ref, onErrorCaptured } from 'vue';
import { useI18n } from 'vue-i18n';
import HomePage from './components/HomePage.vue';
const failed = ref(false),
  { t } = useI18n();
// AI modified: keep a reload action available even if a child cannot initialize.
onErrorCaptured((error) => {
  console.error(error);
  failed.value = true;
  return false;
});
function reload() {
  window.location.reload();
}
</script>
<template>
  <main v-if="failed" class="failure">
    <div class="glass">
      <h1>gtab</h1>
      <p role="alert">{{ t('ui.fatal') }}</p>
      <button class="btn btn-primary" @click="reload">{{ t('ui.reload') }}</button>
    </div>
  </main>
  <HomePage v-else />
</template>
<style scoped>
.failure {
  min-height: 100dvh;
  display: grid;
  place-items: center;
}
.failure > div {
  max-width: 30rem;
  margin: 1rem;
  border-radius: 20px;
  padding: 2rem;
  text-align: center;
}
.failure button {
  margin-top: 1rem;
}
</style>
