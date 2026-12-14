import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { caseRegistry } from '@/cases';
import { en } from '@/i18n/en';
import { ja } from '@/i18n/ja';

function walk(directory: string, files: string[] = []): string[] {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      walk(path, files);
    } else if (/\.(vue|ts)$/.test(name) && !name.endsWith('.d.ts')) {
      files.push(path);
    }
  }
  return files;
}

const sourceRoot = resolve(process.cwd(), 'src');
const sourceFiles = walk(sourceRoot);

describe('translation usage', () => {
  it('defines every literal t(...) key used in the source', () => {
    const missing: { file: string; key: string }[] = [];
    for (const file of sourceFiles) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\bt\(\s*'([^']+)'/g)) {
        const key = match[1]!;
        if (!(key in ja) || !(key in en)) {
          missing.push({ file: file.slice(sourceRoot.length + 1), key });
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('localizes every field of every shipped case into both languages', () => {
    for (const definition of caseRegistry) {
      const texts = [
        definition.title,
        definition.subtitle,
        ...definition.topology.nodes.flatMap((node) => [node.label, node.note]),
        ...definition.evidence.flatMap((item) => [item.label, item.detail]),
        ...definition.actions.flatMap((action) => [action.label, action.description]),
        ...definition.diagnosis.candidates.map((candidate) => candidate.label),
        ...(definition.sources ?? []).map((source) => source.label),
      ].filter((text): text is NonNullable<typeof text> => Boolean(text));
      for (const text of texts) {
        expect(text.ja.trim(), definition.id).not.toBe('');
        expect(text.en.trim(), definition.id).not.toBe('');
      }
    }
  });
});
