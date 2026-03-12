<script setup lang="ts">
import { computed } from 'vue';

interface RouteSummaryProps {
  duration: number; // in seconds
  distance: number; // in meters
  rainScore: number; // mm of rain
  isBest?: boolean;
  selected?: boolean;
}

const props = withDefaults(defineProps<RouteSummaryProps>(), {
  isBest: false,
  selected: false,
});

const formattedDuration = computed(() => {
  const hours = Math.floor(props.duration / 3600);
  const minutes = Math.floor((props.duration % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes} min`;
});

const formattedDistance = computed(() => {
  return (props.distance / 1000).toFixed(1) + ' km';
});

const rainStatus = computed(() => {
  if (props.rainScore <= 0.1) {
    return {
      label: 'Dry Route',
      class: 'status-dry',
      icon: '☀️'
    };
  }
  if (props.rainScore < 2) {
    return {
      label: 'Light Rain',
      class: 'status-light',
      icon: '🌦️'
    };
  }
  return {
    label: 'Heavy Rain',
    class: 'status-heavy',
    icon: '🌧️'
  };
});
</script>

<template>
  <div
    class="route-card"
    :class="{ 'selected': selected, 'best-route': isBest }"
  >
    <div class="card-left">
      <div class="weather-icon">{{ rainStatus.icon }}</div>
      <div class="route-info">
        <div class="duration-text">{{ formattedDuration }}</div>
        <div class="distance-text">{{ formattedDistance }}</div>
      </div>
    </div>

    <div class="card-right">
      <div class="weather-badge" :class="rainStatus.class">
        {{ rainStatus.label }}
        <span v-if="props.rainScore > 0.1" class="rain-amount">
          ({{ props.rainScore.toFixed(1) }}mm)
        </span>
      </div>
      <div v-if="isBest" class="best-badge">Recommended</div>
    </div>
  </div>
</template>

<style scoped>
.route-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: white;
  border-radius: 16px;
  padding: 10px;
  margin-bottom: 2px;
  margin-right: 2rem;
  margin-left: 2rem;
  box-shadow: 0 4px 12px rgba(0,0,0,0.1);
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
  position: relative;
  overflow: hidden;
}

.route-card:active {
  transform: scale(0.98);
}

.route-card.selected {
  border-color: #3498db;
  background: #f4faff;
}

.route-card.best-route {
  border-color: #2ecc71;
  border-width: 2px;
}

.card-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.weather-icon {
  font-size: 1.5rem;
  background: #f8f9fa;
  width: 44px;
  height: 44px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-radius: 50%;
}

.route-info {
  display: flex;
  flex-direction: column;
}

.duration-text {
  font-size: 1.1rem;
  font-weight: 700;
  color: #2d3436;
}

.distance-text {
  font-size: 0.85rem;
  color: #636e72;
}

.card-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.weather-badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 12px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.status-dry {
  background: #e8f8f5;
  color: #27ae60;
}

.status-light {
  background: #fef5e7;
  color: #e67e22;
}

.status-heavy {
  background: #fdedec;
  color: #c0392b;
}

.best-badge {
  font-size: 0.7rem;
  font-weight: 700;
  color: #2ecc71;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.rain-amount {
  font-weight: 400;
  opacity: 0.8;
  margin-left: 2px;
}
</style>