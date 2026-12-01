<script setup lang="ts">
import { shallowRef, watch, watchEffect } from 'vue';
import { useDocumentVisibility, useMutationObserver } from '@vueuse/core';
import { useFeedback } from '@/stores/feedback';
import type { VioletSkyController } from '@/canvas/violetSky';

const canvas = shallowRef<HTMLCanvasElement>();
const feedback = useFeedback();
const visibility = useDocumentVisibility();
const isReduced = shallowRef(true);
const isDark = shallowRef(false);
const ridgePalettes = [
  { name: 'day', far: '#b3a6dc', near: '#9285c0' },
  { name: 'night', far: '#39315d', near: '#211e40' },
] as const;
let controller: VioletSkyController | undefined;

function syncAppearance() {
  isReduced.value = document.documentElement.dataset.reducedMotion === 'true';
  isDark.value = document.documentElement.dataset.theme === 'dark';
}
syncAppearance();
useMutationObserver(document.documentElement, syncAppearance, {
  attributes: true,
  attributeFilter: ['data-theme', 'data-reduced-motion'],
});
// AI modified: suspend drawing only for visibility and motion preferences; theme changes reuse the renderer.
watchEffect((cleanup) => {
  const surface = canvas.value;
  if (!surface || isReduced.value || visibility.value === 'hidden') return;
  let isActive = true;
  cleanup(() => {
    isActive = false;
    controller?.stop();
    controller = undefined;
  });
  void import('@/canvas/violetSky')
    .then(({ startVioletSky }) => {
      if (isActive)
        controller = startVioletSky(surface, { dark: isDark.value, editing: feedback.editing });
    })
    .catch(() => {
      /* The static landscape is always available. */
    });
});
watch([isDark, () => feedback.editing], ([dark, editing]) => controller?.update({ dark, editing }));
</script>
<template>
  <div class="scenery" aria-hidden="true">
    <div class="sky sky-day" />
    <div class="sky sky-night" />
    <canvas ref="canvas" />
    <div class="orb orb-sun" />
    <div class="orb orb-moon" />
    <svg class="horizon" viewBox="0 0 1600 360" preserveAspectRatio="none">
      <defs>
        <path
          id="far-outline"
          d="M0 84C91 96 133 119 200 122S296 137 363 159S453 169 520 194S643 212 720 204S829 184 930 184S1049 166 1134 161S1263 134 1340 131S1478 103 1600 60V360H0Z"
        />
        <path
          id="near-outline"
          d="M0 167C93 166 191 194 270 207S398 237 484 237S622 219 691 228S815 252 896 238S1027 205 1142 203S1268 211 1350 183S1482 145 1600 151V360H0Z"
        />
        <path
          id="front-outline"
          d="M0 254Q108 225 207 239T405 273T638 271T860 289T1102 261T1362 235T1600 201V360H0Z"
        />
      </defs>
      <g v-for="ridge in ridgePalettes" :key="ridge.name" :class="'horizon-' + ridge.name">
        <defs>
          <linearGradient :id="'ridge-far-' + ridge.name" x2="0" y2="1">
            <stop :stop-color="ridge.far" />
            <stop offset="1" :stop-color="ridge.far" stop-opacity=".24" />
          </linearGradient>
          <linearGradient :id="'ridge-near-' + ridge.name" x2="0" y2="1">
            <stop :stop-color="ridge.near" stop-opacity=".68" />
            <stop offset="1" :stop-color="ridge.near" stop-opacity=".26" />
          </linearGradient>
        </defs>
        <use href="#far-outline" :fill="'url(#ridge-far-' + ridge.name + ')'" />
        <use href="#near-outline" :fill="'url(#ridge-near-' + ridge.name + ')'" />
        <use href="#front-outline" :fill="ridge.near" opacity=".27" />
      </g>
    </svg>
    <div class="edit-grid" />
  </div>
</template>
<style scoped>
.scenery {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
  pointer-events: none;
}
.sky,
.edit-grid,
.scenery canvas,
.scenery::after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.sky-day {
  background: var(--gtab-sky-day);
}
.sky-night {
  background: var(--gtab-sky-night);
}
.sky-night,
.horizon-night,
.orb-moon {
  opacity: 0;
}
:root[data-theme='dark'] .scenery :is(.sky-night, .horizon-night, .orb-moon) {
  opacity: 1;
}
:root[data-theme='dark'] .scenery :is(.horizon-day, .orb-sun) {
  opacity: 0;
}
:root[data-theme-transition='true'] .scenery :is(.sky-night, .horizon-day, .horizon-night, .orb) {
  transition:
    opacity 0.62s var(--gtab-ease),
    transform 0.68s var(--gtab-ease);
}
.scenery::after {
  content: '';
  background: radial-gradient(ellipse at 50% 46%, transparent 50%, #57418b0c);
}
.horizon {
  position: absolute;
  left: 0;
  bottom: -1px;
  width: 100%;
  height: clamp(130px, 30vh, 340px);
  opacity: 0.7;
}
.orb {
  position: absolute;
  left: 77%;
  top: 16%;
  aspect-ratio: 1;
  border-radius: 50%;
}
.orb-sun {
  width: clamp(24px, 3.8vw, 58px);
  background: linear-gradient(155deg, #fff9ef, #fff5d86b);
  box-shadow: 0 0 54px 18px #fff1d740;
}
:root[data-theme='dark'] .orb-sun {
  transform: rotate(14deg) translate(-16px, 32px) scale(0.76);
}
.orb-moon {
  width: clamp(20px, 2.5vw, 40px);
  box-shadow: inset -7px -2px 0 #e7dcffbb;
  transform: rotate(-18deg) translate(18px, 34px) scale(0.72);
}
:root[data-theme='dark'] .orb-moon {
  transform: rotate(18deg);
}
.edit-grid {
  opacity: 0;
  background-image: radial-gradient(var(--gtab-border-strong) 0.8px, transparent 1px);
  background-size: 18px 18px;
  transition: opacity 0.28s var(--gtab-ease);
}
:root[data-editing='true'] .edit-grid {
  opacity: 1;
}
</style>
