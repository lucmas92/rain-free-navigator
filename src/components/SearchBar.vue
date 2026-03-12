<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { getAutocompleteSuggestions } from '../services/routingService';
import type { Location } from '../types';

const searchQuery = ref('');
const suggestions = ref<Location[]>([]);
const searchInput = ref<HTMLInputElement | null>(null);
const emit = defineEmits(['place-selected']);

// 1. Gestione Scorciatoia Tastiera (Cmd+K / Ctrl+K)
const handleKeyDown = (e: KeyboardEvent) => {
  console.log('tasto e', e)
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    console.log('ricerca avviata')
    e.preventDefault();
    searchInput.value?.focus();
  }
};

// 2. Autocomplete con Debounce (per non sovraccaricare l'API)
let debounceTimeout: number;
watch(searchQuery, (newQuery) => {
  clearTimeout(debounceTimeout);
  if (newQuery.length < 3) {
    suggestions.value = [];
    return;
  }
  debounceTimeout = window.setTimeout(async () => {
    suggestions.value = await getAutocompleteSuggestions(newQuery);
  }, 300);
});

const selectPlace = (place: Location) => {
  searchQuery.value = place.name || '';
  suggestions.value = [];
  emit('place-selected', place);
};

onMounted(() => window.addEventListener('keydown', handleKeyDown));
onUnmounted(() => window.removeEventListener('keydown', handleKeyDown));
</script>

<template>
  <div class="search-wrapper">
    <div class="input-group">
      <input
          ref="searchInput"
          v-model="searchQuery"
          placeholder="Cerca destinazione (Cmd+K)"
          type="text"
      />
      <kbd>⌘K</kbd>
    </div>

    <ul v-if="suggestions.length > 0" class="suggestions-list">
      <li
          v-for="(s, i) in suggestions"
          :key="i"
          @click="selectPlace(s)"
      >
        📍 {{ s.name }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.search-wrapper {
  position: relative;
  width: 300px;
}
.input-group {
  display: flex;
  align-items: center;
  background: white;
  padding: 5px 10px;
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0,0,0,0.1);
}
input {
  border: none;
  outline: none;
  padding: 8px;
  flex-grow: 1;
}
kbd {
  background: #eee;
  border-radius: 3px;
  padding: 2px 5px;
  font-size: 0.8rem;
  color: #666;
}
.suggestions-list {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: white;
  border-radius: 8px;
  margin-top: 5px;
  list-style: none;
  padding: 0;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  z-index: 2000;
}
.suggestions-list li {
  padding: 10px;
  cursor: pointer;
  border-bottom: 1px solid #eee;
}
.suggestions-list li:hover {
  background: #f8f9fa;
}
</style>