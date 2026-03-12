<script setup lang="ts">
import { ref } from 'vue';

const isOpen = ref(true);

const toggleSheet = () => {
  isOpen.value = !isOpen.value;
};
</script>

<template>
  <div
    class="bottom-sheet"
    :class="{ 'closed': !isOpen }"
  >
    <div class="drag-handle" @click="toggleSheet">
      <div class="handle-bar"></div>
    </div>
    <div class="sheet-content">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped>
.bottom-sheet {
  position: fixed;
  bottom: 0;
  left: 0;
  width: 100%;
  max-width: 600px;
  background: white;
  border-radius: 24px 24px 0 0;
  box-shadow: 0 -8px 30px rgba(0,0,0,0.12);
  z-index: 1000;
  padding: 0 20px 20px;
  transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
  /* Center horizontally on larger screens */
  left: 50%;
  transform: translateX(-50%);
  max-height: 80vh;
  display: flex;
  flex-direction: column;
}

.bottom-sheet.closed {
  transform: translateX(-50%) translateY(calc(100% - 60px));
}

.drag-handle {
  width: 100%;
  height: 40px;
  display: flex;
  justify-content: center;
  align-items: center;
  cursor: grab;
  touch-action: none;
  flex-shrink: 0;
}

.handle-bar {
  width: 48px;
  height: 5px;
  background: #e2e8f0;
  border-radius: 10px;
}

.sheet-content {
  overflow-y: auto;
  max-height: calc(80vh - 40px);
  padding-bottom: 24px;
}
</style>