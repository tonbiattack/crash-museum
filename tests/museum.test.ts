import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { beforeEach, describe, expect, it } from 'vitest';

import App from '@/App.vue';
import { setLocale } from '@/i18n';
import { PROGRESS_KEY } from '@/progress/progress';
import { useProgress } from '@/progress/useProgress';
import { router } from '@/router';

async function renderMuseum() {
  await router.push('/');
  await router.isReady();
  return mount(App, { global: { plugins: [router] } });
}

describe('museum case selection', () => {
  beforeEach(() => {
    setLocale('ja');
    window.localStorage.clear();
    useProgress().reset();
  });

  it('lists the case with its progress state and metadata', async () => {
    const wrapper = await renderMuseum();
    const card = wrapper.get('[data-testid="case-card"]');
    expect(card.text()).toContain('接続プールの枯渇');
    expect(card.text()).toContain('データベース');
    expect(card.text()).toContain('中級');
    expect(card.text()).toContain('約15分');
    expect(card.text()).toContain('架空の障害');
    expect(wrapper.get('[data-testid="case-progress-db-pool-exhaustion"]').text()).toBe('未挑戦');
    wrapper.unmount();
  });

  it('filters cases by search text', async () => {
    const wrapper = await renderMuseum();
    await wrapper.get('[data-testid="case-search"]').setValue('プール');
    expect(wrapper.findAll('[data-testid="case-card"]')).toHaveLength(1);
    await wrapper.get('[data-testid="case-search"]').setValue('存在しない語');
    expect(wrapper.findAll('[data-testid="case-card"]')).toHaveLength(0);
    expect(wrapper.get('[data-testid="case-filter-empty"]').isVisible()).toBe(true);
    expect(wrapper.get('[data-testid="case-count"]').text()).toBe('0 件');
    wrapper.unmount();
  });

  it('filters cases by category and difficulty', async () => {
    const wrapper = await renderMuseum();
    await wrapper.get('[data-testid="filter-category"]').setValue('deployment');
    expect(wrapper.findAll('[data-testid="case-card"]')).toHaveLength(1);
    await wrapper.get('[data-testid="filter-category"]').setValue('all');
    await wrapper.get('[data-testid="filter-difficulty"]').setValue('2');
    expect(wrapper.findAll('[data-testid="case-card"]')).toHaveLength(2);
    await wrapper.get('[data-testid="filter-difficulty"]').setValue('3');
    expect(wrapper.findAll('[data-testid="case-card"]')).toHaveLength(3);
    wrapper.unmount();
  });

  it('shows the saved progress for a case', async () => {
    const wrapper = await renderMuseum();
    const { record } = useProgress();
    record('db-pool-exhaustion', 80, false);
    await nextTick();
    expect(wrapper.get('[data-testid="case-progress-db-pool-exhaustion"]').text()).toBe(
      '未クリア（最高 80 点・挑戦 1 回）',
    );
    record('db-pool-exhaustion', 91, true);
    await nextTick();
    expect(wrapper.get('[data-testid="case-progress-db-pool-exhaustion"]').text()).toBe('クリア済み（最高 91 点）');
    wrapper.unmount();
  });

  it('resets saved progress after confirmation', async () => {
    const wrapper = await renderMuseum();
    useProgress().record('db-pool-exhaustion', 80, true);
    await nextTick();
    expect(window.localStorage.getItem(PROGRESS_KEY)).not.toBeNull();

    await wrapper.get('[data-testid="progress-reset"]').trigger('click');
    expect(wrapper.get('[role="alertdialog"]').text()).toContain('元に戻せません');

    await wrapper.get('[data-testid="progress-reset-confirm"]').trigger('click');
    await nextTick();
    expect(wrapper.get('[data-testid="case-progress-db-pool-exhaustion"]').text()).toBe('未挑戦');
    expect(window.localStorage.getItem(PROGRESS_KEY)).toBeNull();
    wrapper.unmount();
  });
});
