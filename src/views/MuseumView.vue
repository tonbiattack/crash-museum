<script setup lang="ts">
import { t } from '@/i18n';
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('museum.title') }}</h1>
        <p>{{ t('museum.lead') }}</p>
      </div>
    </header>

    <section class="museum-cases" aria-labelledby="cases-heading">
      <h2 id="cases-heading">{{ t('museum.casesHeading') }}</h2>
      <div class="empty-state">
        <h3>{{ t('museum.empty.title') }}</h3>
        <p class="muted">{{ t('museum.empty.body') }}</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.museum-cases {
  margin-top: 1.75rem;
}

.museum-cases > h2 {
  margin-bottom: 0.75rem;
}

.empty-state h3 {
  margin-bottom: 0.35rem;
}
</style>
