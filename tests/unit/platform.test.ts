import { mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '@/App.vue';
import { createGtabI18n } from '@/i18n';
import { PLATFORM_KEY } from '@/platform';
import { createWebPlatform } from '@/platform/web';

describe('web platform adapter', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('persists and removes values in localStorage', async () => {
    const platform = createWebPlatform();

    await platform.storage.set('sample', { count: 2 });
    expect(await platform.storage.get<{ count: number }>('sample')).toEqual({ count: 2 });

    await platform.storage.remove('sample');
    expect(await platform.storage.get('sample')).toBeNull();
  });

  it('reports bookmarks as unsupported in web runtime', async () => {
    const platform = createWebPlatform();

    expect(platform.bookmarks.isSupported()).toBe(false);
    expect(await platform.bookmarks.hasPermission()).toBe(false);
    expect(await platform.bookmarks.requestPermission()).toBe(false);
    await expect(platform.bookmarks.getTree()).rejects.toThrow('BOOKMARKS_UNSUPPORTED');
  });

  it('serializes concurrent mutations with locks', async () => {
    const platform = createWebPlatform();
    const order: string[] = [];

    await Promise.all([
      platform.locks.withLock('pages', async () => {
        order.push('a-start');
        await new Promise((resolve) => setTimeout(resolve, 15));
        order.push('a-end');
      }),
      platform.locks.withLock('pages', async () => {
        order.push('b-start');
        order.push('b-end');
      }),
    ]);

    expect(order).toEqual(['a-start', 'a-end', 'b-start', 'b-end']);
  });
});

describe('App shell', () => {
  it('mounts with injected platform and i18n', () => {
    const platform = createWebPlatform();
    const wrapper = mount(App, {
      global: {
        plugins: [createPinia(), createGtabI18n('zh-CN')],
        provide: {
          [PLATFORM_KEY]: platform,
        },
      },
    });

    expect(wrapper.text()).toContain('gtab');
    expect(wrapper.text()).toContain('你的数据默认只保存在当前浏览器中。');
    expect(wrapper.text()).toContain(`v${platform.runtime.version}`);
  });
});
