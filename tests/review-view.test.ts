import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

import { getCase } from '@/cases';
import { caseFixtures } from '@/cases/fixtures';
import ResultReview from '@/components/play/ResultReview.vue';
import { buildReview, runFixture, type CaseDefinition } from '@/engine';
import { setLocale } from '@/i18n';

const metaCase = getCase('meta-bgp-withdrawal') as CaseDefinition;

describe('ResultReview sources', () => {
  beforeEach(() => {
    setLocale('ja');
  });

  it('shows the incident, publish, and verification dates of a real source', () => {
    const result = runFixture(metaCase, caseFixtures['meta-bgp-withdrawal']![0]!);
    const wrapper = mount(ResultReview, {
      props: { definition: metaCase, review: buildReview(result.state, metaCase) },
      global: { stubs: { RouterLink: { template: '<a><slot /></a>' } } },
    });
    const sources = wrapper.get('[data-testid="review-sources"]').text();
    expect(sources).toContain('発生日: 2021-10-04');
    expect(sources).toContain('公開日: 2021-10-05');
    expect(sources).toContain('確認日: 2026-12-14');
    expect(sources).toContain('公式記事に基づきます');
    wrapper.unmount();
  });
});
