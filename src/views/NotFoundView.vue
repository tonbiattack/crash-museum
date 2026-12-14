<script setup lang="ts">
import { t } from '@/i18n';
</script>

<template>
  <div class="container page">
    <header class="page-header">
      <div class="stack stack--tight">
        <h1>{{ t('notFound.title') }}</h1>
        <p>{{ t('notFound.body') }}</p>
      </div>
    </header>
    <p class="not-found-action">
      <RouterLink :to="{ name: 'museum' }" class="btn">
        {{ t('notFound.back') }}
      </RouterLink>
    </p>
  </div>
</template>

<style scoped>
.not-found-action {
  margin-top: 1.5rem;
}
</style>
