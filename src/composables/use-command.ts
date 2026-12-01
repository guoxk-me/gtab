import { useI18n } from 'vue-i18n';
import { useFeedback } from '@/stores/feedback';
import { WorkspaceIssue } from '@/stores/workspace';
export function useCommand() {
  const { t } = useI18n();
  const feedback = useFeedback();
  // AI modified: surface persistence errors before closing forms or announcing a successful edit.
  return async function run(
    action: () => Promise<unknown>,
    success?: string,
    saveError = 'saveFailed',
  ) {
    try {
      await action();
      if (success) feedback.notify(success);
      return true;
    } catch (error) {
      const reason = error instanceof WorkspaceIssue ? error.message : 'saveFailed';
      feedback.notify(t('ui.' + (reason === 'saveFailed' ? saveError : reason)), {
        error: true,
        ...(reason === 'saveFailed' || reason === 'quota'
          ? { label: t('ui.retry'), undo: () => void run(action, success, saveError) }
          : {}),
      });
      return false;
    }
  };
}
