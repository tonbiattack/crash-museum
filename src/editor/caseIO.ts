import type { CaseDefinition } from '@/engine/types';
import { parseCase } from '@/engine/schema';

/**
 * Case import/export for the editor. Input is JSON only: nothing is evaluated,
 * imported text is parsed and validated against the same schema as the bundled
 * cases. History export lives in `progress/export.ts` for the same reason.
 */
export const EDITOR_CASE_KEY = 'crash-museum.editor-case';
export const EDITOR_PREVIEW_ID = 'editor-preview';
export const MAX_CASE_JSON_BYTES = 100_000;

export type CaseImportResult =
  | { ok: true; definition: CaseDefinition }
  | { ok: false; errors: string[] };

export function parseCaseJson(
  raw: string,
  options: { allowPreviewId?: boolean } = {},
): CaseImportResult {
  if (raw.length > MAX_CASE_JSON_BYTES) {
    return { ok: false, errors: [`JSONが大きすぎます（上限 ${MAX_CASE_JSON_BYTES} バイト）。`] };
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    return { ok: false, errors: [`JSONとして読めません: ${(error as Error).message}`] };
  }
  try {
    const definition = parseCase(value);
    if (!options.allowPreviewId && definition.id === EDITOR_PREVIEW_ID) {
      return { ok: false, errors: [`id「${EDITOR_PREVIEW_ID}」は予約されています。`] };
    }
    return { ok: true, definition };
  } catch (error) {
    const issues = (error as { issues?: Array<{ path: Array<string | number>; message: string }> }).issues;
    if (issues?.length) {
      return {
        ok: false,
        errors: issues.map((issue) => {
          const path = issue.path.join('.');
          return path ? `${path}: ${issue.message}` : issue.message;
        }),
      };
    }
    return { ok: false, errors: [(error as Error).message] };
  }
}

export function serializeCase(definition: CaseDefinition): string {
  return JSON.stringify(definition, null, 2);
}

export function loadEditorCase(): CaseDefinition | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const raw = window.sessionStorage.getItem(EDITOR_CASE_KEY);
    if (!raw) return undefined;
    const result = parseCaseJson(raw, { allowPreviewId: true });
    return result.ok ? result.definition : undefined;
  } catch {
    return undefined;
  }
}

export function saveEditorCase(definition: CaseDefinition): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.sessionStorage.setItem(EDITOR_CASE_KEY, serializeCase(definition));
    return true;
  } catch {
    return false;
  }
}
