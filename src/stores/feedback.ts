import { defineStore } from 'pinia';
import { shallowRef, ref } from 'vue';
type NoticeOptions = { error?: boolean; undo?: () => void; label?: string };
export const useFeedback = defineStore('feedback', () => {
  const editing = ref(false);
  const notice = shallowRef<NoticeOptions & { message: string }>();

  const question = shallowRef<{
    title: string;
    description: string;
    choices: string[];
    resolve: (answer: number) => void;
  }>();
  function ask(title: string, description: string, ...choices: string[]) {
    question.value?.resolve(-1);
    return new Promise<number>((resolve) => {
      question.value = { title, description, choices, resolve };
    });
  }
  function answer(index: number) {
    question.value?.resolve(index);
    question.value = undefined;
  }
  // AI modified: one replacement notification keeps the last undo action unambiguous.
  function notify(message: string, options: NoticeOptions = {}) {
    notice.value = { message, ...options };
  }
  return { editing, notice, question, ask, answer, notify };
});
