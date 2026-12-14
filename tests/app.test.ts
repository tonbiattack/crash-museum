import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { beforeEach, describe, expect, it } from 'vitest';

import App from '@/App.vue';
import { setLocale } from '@/i18n';
import { router } from '@/router';

async function renderAt(path: string) {
  await router.push(path);
  await router.isReady();
  return mount(App, { global: { plugins: [router] } });
}

describe('application shell', () => {
  beforeEach(() => {
    setLocale('ja');
  });

  it('renders the museum at the root route', async () => {
    const wrapper = await renderAt('/');
    expect(wrapper.get('h1').text()).toBe('博物館');
    expect(wrapper.get('h1').attributes('id')).toBeUndefined();
    wrapper.unmount();
  });

  it('switches the interface language', async () => {
    const wrapper = await renderAt('/');
    await wrapper.get('button.locale-switch').trigger('click');
    await nextTick();
    expect(wrapper.get('h1').text()).toBe('Museum');
    expect(document.documentElement.lang).toBe('en');
    wrapper.unmount();
  });

  it('renders the how-to-play page with the case flow', async () => {
    const wrapper = await renderAt('/about');
    expect(wrapper.get('h1').text()).toBe('遊び方');
    expect(wrapper.findAll('.flow-list li')).toHaveLength(4);
    wrapper.unmount();
  });

  it('renders a not-found page for unknown routes', async () => {
    const wrapper = await renderAt('/does-not-exist');
    expect(wrapper.get('h1').text()).toBe('ページが見つかりません');
    wrapper.unmount();
  });
});
