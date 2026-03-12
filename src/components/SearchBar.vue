<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { getAutocompleteSuggestions } from '../services/routingService';
import type { Location } from '../types';

interface SearchBarProps {
  placeholder?: string;
}

const props = withDefaults(defineProps<SearchBarProps>(), {
  placeholder: 'Search destination'
});

const searchQuery = ref('');
const suggestions = ref<Location[]>([]);
const searchInput = ref<HTMLInputElement | null>(null);
const emit = defineEmits(['place-selected']);

// 1. Keyboard Shortcut (Cmd+K / Ctrl+K)
const handleKeyDown = (e: KeyboardEvent) => {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault();
    searchInput.value?.focus();
  }
};

// 2. Autocomplete with Debounce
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

const clear = () => {
  searchQuery.value = '';
  suggestions.value = [];
};

defineExpose({ clear });

onMounted(() => window.addEventListener('keydown', handleKeyDown));
onUnmounted(() => window.removeEventListener('keydown', handleKeyDown));
</script>

<template>
  <div class="search-wrapper">
    <div class="input-container">
      <span class="search-icon">🔍</span>
      <input
        ref="searchInput"
        v-model="searchQuery"
        :placeholder="props.placeholder"
        type="text"
        aria-label="Search destination"
      />
      <div class="shortcut-hint">⌘K</div>
    </div>

    <transition name="fade">
      <ul v-if="suggestions.length > 0" class="suggestions-list">
        <li
          v-for="(s, i) in suggestions"
          :key="i"
          @click="selectPlace(s)"
          tabindex="0"
        >
          <span class="location-icon">📍</span>
          <span class="location-name">{{ s.name }}</span>
        </li>
      </ul>
    </transition>
  </div>
</template>

<style scoped>
.search-wrapper {
  position: relative;
  width: 100%;
}

.input-container {
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: blur(10px);
  padding: 12px 16px;
  border-radius: 12px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
  border: 1px solid transparent;
}

.input-container:focus-within {
  box-shadow: 0 6px 24px rgba(52, 152, 219, 0.15);
  border-color: #3498db;
  transform: translateY(-1px);
}

.search-icon {
  margin-right: 12px;
  opacity: 0.5;
  font-size: 1.1rem;
}

input {
  border: none;
  outline: none;
  background: transparent;
  flex-grow: 1;
  font-size: 1rem;
  color: #2c3e50;
  width: 100%;
}

input::placeholder {
  color: #95a5a6;
}

.shortcut-hint {
  background: #f0f2f5;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 0.75rem;
  color: #7f8c8d;
  font-weight: 600;
  border: 1px solid #e1e4e8;
  pointer-events: none;
}

.suggestions-list {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  background: white;
  border-radius: 12px;
  list-style: none;
  padding: 8px 0;
  box-shadow: 0 10px 30px rgba(0,0,0,0.15);
  z-index: 2000;
  max-height: 300px;
  overflow-y: auto;
}

.suggestions-list li {
  padding: 12px 16px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 12px;
  transition: background 0.2s;
  color: #34495e;
}

.suggestions-list li:hover,
.suggestions-list li:focus {
  background: #f8fbff;
  outline: none;
  color: #3498db;
}

.suggestions-list li:last-child {
  border-bottom: none;
}

.location-icon {
  font-size: 1.1rem;
}

.location-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 0.95rem;
}

/* Animations */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}
</style>