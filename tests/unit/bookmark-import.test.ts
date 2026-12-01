import { createPinia } from 'pinia';
import { mount, flushPromises } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import BookmarkImport from '@/components/BookmarkImport.vue';
import { createGtabI18n } from '@/i18n';
import { PLATFORM_KEY } from '@/platform';
import { createWebPlatform } from '@/platform/web';
import { useFeedback } from '@/stores/feedback';
import { useWorkspace } from '@/stores/workspace';

function mountImport() {
  localStorage.clear();
  const platform = createWebPlatform();
  const pinia = createPinia();
  vi.spyOn(platform.bookmarks, 'isSupported').mockReturnValue(true);
  const permission = vi.spyOn(platform.bookmarks, 'requestPermission').mockResolvedValue(true);
  const tree = vi
    .spyOn(platform.bookmarks, 'getTree')
    .mockResolvedValue([{ id: '1', title: 'Example', url: 'https://example.com/' }]);
  const panel = mount(BookmarkImport, {
    global: { plugins: [pinia, createGtabI18n('en')], provide: { [PLATFORM_KEY]: platform } },
  });
  const workspace = useWorkspace(pinia);
  const feedback = useFeedback(pinia);
  return { panel, permission, tree, workspace, feedback };
}
it('requests access in the click handler and allows a second attempt after denial', async () => {
  const { panel, permission, tree, workspace } = mountImport();
  try {
    permission.mockResolvedValueOnce(false);
    panel.get<HTMLButtonElement>('button.btn-primary').element.click();
    expect(permission).toHaveBeenCalledOnce();
    await flushPromises();
    expect(tree).not.toHaveBeenCalled();
    expect(panel.get('[role=status]').text()).toMatch(/permission/i);
    panel.get<HTMLButtonElement>('button.btn-primary').element.click();
    await flushPromises();
    expect(tree).toHaveBeenCalledOnce();
    expect(workspace.workspace.pages.pages[0]?.items).toHaveLength(4);
  } finally {
    panel.unmount();
  }
});
it('keeps the current page after cancellation or read failure and replaces it after confirmation', async () => {
  const { panel, tree, workspace, feedback } = mountImport();
  try {
    await panel.get('[data-choice="replace"]').trigger('click');
    async function answer(choice: number) {
      panel.get<HTMLButtonElement>('button.btn-primary').element.click();
      await flushPromises();
      expect(feedback.question).toBeDefined();
      feedback.answer(choice);
      await flushPromises();
    }
    await answer(-1);
    expect(tree).not.toHaveBeenCalled();
    tree.mockRejectedValueOnce(new Error('Unavailable'));
    await answer(0);
    expect(workspace.workspace.pages.pages[0]?.items).toHaveLength(3);
    expect(panel.get('[role=status]').text()).toMatch(/bookmarks/i);
    await answer(0);
    expect(workspace.workspace.pages.pages[0]?.items.map((entry) => entry.name)).toEqual([
      'Example',
    ]);
  } finally {
    panel.unmount();
  }
});
