import { parseCase } from '@/engine/schema';
import type { CaseDefinition } from '@/engine/types';

import { dbPoolExhaustionDefinition } from './db-pool-exhaustion';
import { deployConfig5xxDefinition } from './deploy-config-5xx';
import { metaBgpWithdrawalDefinition } from './meta-bgp-withdrawal';
import { cloudflareWafRegexDefinition } from './cloudflare-waf-regex';
import { gitlabDbDeletionDefinition } from './gitlab-db-deletion';

/**
 * The case registry. Every definition is validated when the module loads so a
 * broken case fails loudly during development instead of mid-play.
 */
export const caseRegistry: readonly CaseDefinition[] = [
  parseCase(dbPoolExhaustionDefinition),
  parseCase(deployConfig5xxDefinition),
  parseCase(metaBgpWithdrawalDefinition),
  parseCase(cloudflareWafRegexDefinition),
  parseCase(gitlabDbDeletionDefinition),
];

export function listCases(): readonly CaseDefinition[] {
  return caseRegistry;
}

export function getCase(id: string): CaseDefinition | undefined {
  return caseRegistry.find((definition) => definition.id === id);
}
