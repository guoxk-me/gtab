<script setup lang="ts">
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
} from '@ui-sdk/vue/alert-dialog';
import { useFeedback } from '@/stores/feedback';
import { useI18n } from 'vue-i18n';
const feedback = useFeedback(),
  { t } = useI18n();
// AI modified: load the confirmation dialog only for operations that require a decision.
</script>
<template>
  <AlertDialog
    v-if="feedback.question"
    :open="true"
    @open-change="(open) => !open && feedback.answer(-1)"
  >
    <AlertDialogContent class="panel">
      <AlertDialogTitle>{{ feedback.question.title }}</AlertDialogTitle>
      <AlertDialogDescription>{{ feedback.question.description }}</AlertDialogDescription>
      <div class="actions dialog-actions">
        <button class="btn btn-ghost" @click="feedback.answer(-1)">{{ t('ui.cancel') }}</button>
        <button
          v-for="(choice, i) in feedback.question.choices"
          :key="choice"
          class="btn"
          :class="i === feedback.question.choices.length - 1 ? 'btn-danger' : 'btn-secondary'"
          @click="feedback.answer(i)"
        >
          {{ choice }}
        </button>
      </div>
    </AlertDialogContent>
  </AlertDialog>
</template>
