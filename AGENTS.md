## ***🎯 Project Overview***

***Name:** Rain-Free Navigator (PWA) **Stack:** Vue 3 (Composition API), TypeScript, Vite 8, Leaflet, OpenRouteService API, Open-Meteo API. **Core Purpose:** A smart navigation tool that calculates multiple routes between two points and selects the "driest" one based on hyper-local, time-specific weather forecasts (Nowcasting).*

---

## ***🛠 Current Technical State***

* ***Map Engine:** Leaflet.js with OpenStreetMap tiles.*
* ***Routing:** OpenRouteService (POST /directions/driving-car). Handles toll avoidance and alternative routes (max 3, max 150km for alternatives).*
* ***Weather:** Open-Meteo API. Fetches `minutely_15` precipitation data for sampled waypoints along the route, matching the estimated time of arrival (ETA) at each point.*
* ***Search:** Geocoding & Autocomplete via OpenRouteService. Supports `Cmd+K` / `Ctrl+K` shortcuts and keyboard navigation.*
* ***Data Model:** Routes are analyzed by summing expected precipitation (mm) across sampled waypoints.*
  ---

  ## ***🎨 UX/UI Requirements (TO BE IMPLEMENTED)***

*The goal is to transform the current functional prototype into a **modern, premium-feel PWA**.*

## ***📱 General Principles***

* ***Mobile-First:** Design for one-handed use. Essential controls should be at the bottom or easily reachable.*
* ***Responsive:** Fluid layout from iPhone SE to Ultra-wide monitors.*
* ***Modern Aesthetic:** Clean, minimal, using a glassmorphism approach or "Apple-style" cards.*
* ***Loading States:** Provide skeleton screens or elegant loaders during API fetches (Routing \+ Weather analysis can take 2-3 seconds).*

  ## ***📍 Layout Structure***

1. ***The Map (Background):** Should be full-screen (`100vh`).*
2. ***Search Header:** A floating, semi-transparent bar at the top (incorporating the `Cmd+K` logic).*
3. ***Action Card (Bottom):***
   * *A sliding "Bottom Sheet" (common in Maps apps).*
   * *Contains: Destination details, "Avoid Tolls" toggle, "Calculate" button.*
4. ***Results View:***
   * *If rain is found: High-visibility warning (Yellow/Red).*
   * *Route cards: Showing Distance, Time, and "Dryness Score".*
   * *Highlight the "Best Route" with a distinct border or badge.*

   ## ***🎨 Design Tokens (Suggested)***

* ***Primary Color:** `#3498db` (Weather Blue).*
* ***Success Color:** `#2ecc71` (Dry Route).*
* ***Danger/Rain Color:** `#e74c3c` (Heavy Rain).*
* ***Glass Effect:** `backdrop-filter: blur(10px); background: rgba(255, 255, 255, 0.8);`*
  ---

  ## ***🚀 Agent Instructions for Implementation***

*When generating the UI, please follow these steps:*

1. ***Component Refactoring:***
   * *Move the search bar into a dedicated floating component.*
   * *Create a `RouteSummaryCard.vue` for the results.*
   * *Implement a "Bottom Sheet" component for mobile users.*
2. ***Visual Map Feedback:***
   * *Style the Leaflet paths: Use a gradient or dashed lines if rain is expected, or simply solid Green (Dry) vs Solid Orange/Red (Rainy).*
   * *Add "Rain Markers" (small cloud icons) on the map at the exact coordinates where `precipitation > 0`.*
3. ***Accessibility:***
   * *Ensure high contrast for outdoor usage (sunlight).*
   * *ARIA labels for search and toggles.*
4. ***PWA Polish:***
   * *Ensure all buttons have a minimum touch target of `44x44px`.*
   * *Add "Pull-to-refresh" style interactions if applicable.*

   ---

   ## ***🚦 Constraints & Logic***

* ***The 150km Limit:** If the distance exceeds 150km, the UI must gracefully disable the "Alternatives" feature and explain why to the user.*
* ***Empty States:** Handle "No results found" or "Geolocation denied" with friendly, actionable illustrations or messages.*
* ***Keyboard Shortcuts:** Maintain the `Cmd+K` focus logic and arrow-key navigation in the autocomplete dropdown.*