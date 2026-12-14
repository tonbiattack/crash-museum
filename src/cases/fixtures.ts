import type { CaseFixture } from '@/engine/fixtures';

/**
 * Scripted play-throughs for every shipped case. CI runs these, so a case that
 * cannot be solved — or a mistake that accidentally passes — fails the build.
 */
export const caseFixtures: Record<string, CaseFixture[]> = {
  'db-pool-exhaustion': [
    {
      name: 'intended: stop the batch and add an alarm',
      diagnosis: 'connection-leak',
      actions: [
        'read-app-logs',
        'inspect-pool',
        'inspect-batch',
        'raise-pool',
        'stop-batch',
        'add-pool-alarm',
      ],
      finalWaitSeconds: 10,
      expect: { outcome: 'resolved', minScore: 90 },
    },
    {
      name: 'alternative: stop the batch without raising the limit first',
      diagnosis: 'connection-leak',
      actions: ['read-app-logs', 'inspect-pool', 'inspect-batch', 'stop-batch'],
      finalWaitSeconds: 10,
      expect: { outcome: 'resolved', minScore: 70 },
    },
    {
      name: 'mistake: restart the API and let retries pile up',
      diagnosis: 'retry-storm',
      actions: ['restart-api'],
      finalWaitSeconds: 200,
      expect: { outcome: 'failed' },
    },
  ],
  'deploy-config-5xx': [
    {
      name: 'intended: read the diff, roll back, add validation',
      diagnosis: 'bad-config',
      actions: [
        'read-deploy-diff',
        'inspect-pods',
        'inspect-healthchecks',
        'rollback-release',
        'add-config-check',
      ],
      finalWaitSeconds: 12,
      expect: { outcome: 'resolved', minScore: 90 },
    },
    {
      name: 'alternative: roll back with two pieces of evidence',
      diagnosis: 'bad-config',
      actions: ['read-deploy-diff', 'inspect-pods', 'rollback-release'],
      finalWaitSeconds: 12,
      expect: { outcome: 'resolved', minScore: 70 },
    },
    {
      name: 'mistake: restart pods without fixing the config',
      diagnosis: 'bad-config',
      actions: ['restart-pods'],
      finalWaitSeconds: 200,
      expect: { outcome: 'failed' },
    },
  ],
  'meta-bgp-withdrawal': [
    {
      name: 'intended: confirm the withdrawal and restore routes',
      diagnosis: 'bgp-withdrawal',
      actions: ['check-looking-glass', 'query-dns', 'use-oob', 'restore-routes', 'drill'],
      finalWaitSeconds: 15,
      expect: { outcome: 'resolved', minScore: 90 },
    },
    {
      name: 'alternative: restore on site with out-of-band access',
      diagnosis: 'bgp-withdrawal',
      actions: ['use-oob', 'onsite-restore'],
      finalWaitSeconds: 15,
      expect: { outcome: 'resolved', minScore: 70 },
    },
    {
      name: 'mistake: restart DNS without routes',
      diagnosis: 'dns-thrash',
      actions: ['restart-dns'],
      finalWaitSeconds: 200,
      expect: { outcome: 'failed' },
    },
  ],
  'cloudflare-waf-regex': [
    {
      name: 'intended: disable WAF and bound regex time',
      diagnosis: 'waf-regex',
      actions: ['check-edge-cpu', 'check-waf-deploy', 'review-rule', 'bypass-waf', 'add-regex-timeout'],
      finalWaitSeconds: 10,
      expect: { outcome: 'resolved', minScore: 90 },
    },
    {
      name: 'alternative: disable WAF before reading the rule',
      diagnosis: 'waf-regex',
      actions: ['check-edge-cpu', 'bypass-waf'],
      finalWaitSeconds: 10,
      expect: { outcome: 'resolved', minScore: 70 },
    },
    {
      name: 'mistake: reapply the broken rule',
      diagnosis: 'waf-regex',
      actions: ['reapply-rules'],
      finalWaitSeconds: 120,
      expect: { outcome: 'failed' },
    },
  ],
  'gitlab-db-deletion': [
    {
      name: 'intended: verify backups and restore from a snapshot',
      diagnosis: 'primary-deleted',
      actions: [
        'check-primary',
        'check-replica',
        'inspect-backups',
        'stop-writes',
        'restore-snapshot',
        'add-backup-monitoring',
      ],
      finalWaitSeconds: 15,
      expect: { outcome: 'resolved', minScore: 90 },
    },
    {
      name: 'alternative: restore from the snapshot without checking the replica',
      diagnosis: 'primary-deleted',
      actions: ['check-primary', 'inspect-backups', 'stop-writes', 'restore-snapshot'],
      finalWaitSeconds: 15,
      expect: { outcome: 'resolved', minScore: 70 },
    },
    {
      name: 'mistake: promote the empty replica',
      diagnosis: 'primary-deleted',
      actions: ['promote-replica'],
      finalWaitSeconds: 200,
      expect: { outcome: 'failed' },
    },
  ],
};
