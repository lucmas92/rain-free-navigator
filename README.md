# 🌧️ Rain-Free Navigator (PWA)

[![Vue 3](https://img.shields.io/badge/Vue.js-3.0-4FC08D?style=flat&logo=vue.js)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat&logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=flat&logo=vite)](https://vitejs.dev/)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-199900?style=flat&logo=leaflet)](https://leafletjs.com/)

**Rain-Free Navigator** is a smart, mobile-first Progressive Web App (PWA) designed to help you dodge the rain. By analyzing hyper-local weather forecasts along multiple route alternatives, it suggests the driest path to your destination.

---

## 🚀 Key Features

- **Smart Routing**: Calculates up to 3 alternative routes between your location and destination.
- **Weather Analysis**: Fetches `minutely_15` precipitation data for sampled waypoints along each route, matching your estimated time of arrival (ETA) at each point.
- **Visual Feedback**:
  - Routes are color-coded (Green for dry, Red for rain).
  - Rain clouds (🌧️) appear on the map exactly where precipitation is expected.
- **Mobile-First Design**:
  - Full-screen map interface.
  - Floating search bar with autocomplete.
  - "Bottom Sheet" for easy one-handed access to route details and controls.
- **Favorites**: Save your "Home" and "Work" locations for one-tap navigation.
- **Toll Avoidance**: Toggle to avoid toll roads instantly.

---

## 🛠 Tech Stack

- **Framework**: Vue 3 (Composition API) + TypeScript
- **Build Tool**: Vite
- **Map Engine**: Leaflet.js with OpenStreetMap tiles
- **Routing API**: OpenRouteService (Directions & Geocoding)
- **Weather API**: Open-Meteo (Free, high-precision forecast)
- **Styling**: Custom CSS with modern glassmorphism effects

---

## 📦 Installation & Setup

### Prerequisites

- Node.js (v18 or higher recommended)
- An API Key for [OpenRouteService](https://openrouteservice.org/) (Free tier available)

### Steps

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/rain-free-navigator.git
   cd rain-free-navigator
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure Environment Variables**
   Create a `.env` file in the root directory:
   ```env
   VITE_ORS_API_KEY=your_openrouteservice_api_key_here
   ```

4. **Run Development Server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## 📱 How to Use

1. **Grant Location Access**: The app needs your GPS location to calculate routes from your position.
2. **Search Destination**: Use the top search bar (or `Cmd+K` shortcut) to find a place.
3. **Select Route**: The app will analyze weather for all available routes.
   - **Green Route**: Dry path.
   - **Red/Dashed Route**: Rain expected.
   - **Cloud Icons**: Show where and when you'll hit rain.
4. **Save Favorites**:
   - Tap "Home" or "Work" in the bottom sheet when no route is active to set your favorite addresses.
   - Once set, tap again to instantly calculate the driest route to that location.

---

## 🤝 Contributing

Contributions are welcome! Please fork the repository and submit a Pull Request.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---

*Note: This project is a prototype and relies on free tier APIs which may have rate limits.*
