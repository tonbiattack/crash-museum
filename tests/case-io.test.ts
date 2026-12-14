import { beforeEach, describe, expect, it } from 'vitest';

import { getCase, resolveCase } from '@/cases';
import {
  EDITOR_CASE_KEY,
  EDITOR_PREVIEW_ID,
  MAX_CASE_JSON_BYTES,
  loadEditorCase,
  parseCaseJson,
  saveEditorCase,
  serializeCase,
} from '@/editor/caseIO';

const template = getCase('db-pool-exhaustion');

beforeEach(() => {
  window.sessionStorage.clear();
});

describe('case import', () => {
  it('rejects malformed JSON without throwing', () => {
    const result = parseCaseJson('{ not json');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain('JSONとして読めません');
  });

  it('rejects JSON that does not match the case schema', () => {
    const result = parseCaseJson(JSON.stringify({ id: 'broken' }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.length).toBeGreaterThan(0);
  });

  it('rejects arbitrary diagnosis candidates and unknown effects', () => {
    const base = JSON.parse(serializeCase(template!));
    base.diagnosis.candidates = [{ id: 'made-up', label: { ja: 'x', en: 'x' } }];
    const badCandidate = parseCaseJson(JSON.stringify(base));
    expect(badCandidate.ok).toBe(false);

    const withUnknownEffect = JSON.parse(serializeCase(template!));
    withUnknownEffect.actions[0].effects = [{ target: 'health', delta: 1 }, { target: 'script', delta: 1 }];
    const badEffect = parseCaseJson(JSON.stringify(withUnknownEffect));
    expect(badEffect.ok).toBe(false);
  });

  it('rejects oversized payloads and the reserved preview id', () => {
    const oversized = parseCaseJson('x'.repeat(MAX_CASE_JSON_BYTES + 1));
    expect(oversized.ok).toBe(false);

    const reserved = JSON.parse(serializeCase(template!));
    reserved.id = 'editor-preview';
    const result = parseCaseJson(JSON.stringify(reserved));
    expect(result.ok).toBe(false);
  });

  it('round-trips a bundled case through export and import', () => {
    const exported = serializeCase(template!);
    const imported = parseCaseJson(exported);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.definition.id).toBe('db-pool-exhaustion');
    expect(serializeCase(imported.definition)).toBe(exported);
  });
});

describe('editor preview storage', () => {
  it('stores and resolves a preview case from session storage', () => {
    expect(loadEditorCase()).toBeUndefined();
    expect(resolveCase('editor-preview')).toBeUndefined();

    const preview = { ...template!, id: EDITOR_PREVIEW_ID };
    expect(saveEditorCase(preview)).toBe(true);
    expect(window.sessionStorage.getItem(EDITOR_CASE_KEY)).toBeTruthy();
    expect(loadEditorCase()?.id).toBe(EDITOR_PREVIEW_ID);
    expect(resolveCase(EDITOR_PREVIEW_ID)?.id).toBe(EDITOR_PREVIEW_ID);
  });

  it('ignores corrupted stored payloads instead of crashing', () => {
    window.sessionStorage.setItem(EDITOR_CASE_KEY, '{"id":"editor-preview"}');
    expect(loadEditorCase()).toBeUndefined();
    expect(resolveCase('editor-preview')).toBeUndefined();
  });
});
