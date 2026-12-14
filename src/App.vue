<script setup lang="ts">
import AppHeader from '@/components/AppHeader.vue';
import { t } from '@/i18n';
</script>

<template>
  <div class="app-shell">
    <a class="skip-link" href="#main">{{ t('skip.toMain') }}</a>
    <AppHeader />
    <main id="main" class="app-main" tabindex="-1">
      <RouterView />
    </main>
    <footer class="app-footer">
      <div class="container">
        <p>{{ t('footer.note') }}</p>
        <p>
          <a
            href="https://github.com/tonbiattack/crash-museum/blob/main/docs/SPEC.md"
            target="_blank"
            rel="noreferrer noopener"
          >
            {{ t('footer.source') }}
          </a>
        </p>
      </div>
    </footer>
  </div>
</template>
