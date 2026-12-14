import { describe, expect, it } from 'vitest';

import { listCases } from '@/cases';
import { caseFixtures } from '@/cases/fixtures';
import { runFixture } from '@/engine/fixtures';

const cases = listCases();

describe('shipped case fixtures', () => {
  it('ships three fixtures for every registered case', () => {
    for (const definition of cases) {
      const fixtures = caseFixtures[definition.id];
      expect(fixtures, `fixtures for ${definition.id}`).toBeDefined();
      expect(fixtures!.length).toBeGreaterThanOrEqual(3);
    }
  });

  it.each(cases.map((definition) => [definition.id, definition] as const))(
    'meets every declared expectation for %s',
    (_id, definition) => {
      for (const fixture of caseFixtures[definition.id]!) {
        const result = runFixture(definition, fixture);
        const resolved = result.state.phase === 'resolved';
        expect(resolved, `${fixture.name}: expected ${fixture.expect.outcome}`).toBe(
          fixture.expect.outcome === 'resolved',
        );
        if (fixture.expect.minScore !== undefined) {
          expect(result.score.total, `${fixture.name}: score`).toBeGreaterThanOrEqual(
            fixture.expect.minScore,
          );
        }
        if (fixture.expect.maxScore !== undefined) {
          expect(result.score.total, `${fixture.name}: score`).toBeLessThanOrEqual(
            fixture.expect.maxScore,
          );
        }
        if (fixture.expect.outcome === 'resolved') {
          expect(result.score.passed, `${fixture.name}: pass`).toBe(true);
          expect(result.score.total).toBeLessThanOrEqual(100);
        }
      }
    },
  );
});
