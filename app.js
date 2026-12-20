(() => {
  "use strict";

  const API_BASE = "https://api.weatherapi.com/v1/current.json";
  const API_KEY = String(window.SKYCRED_CONFIG?.WEATHER_API_KEY || "").trim();

  const CITIES = [
    "Mumbai",
    "Delhi",
    "Bengaluru",
    "Hyderabad",
    "Chennai",
    "Kolkata",
    "Pune",
    "Ahmedabad",
    "New York",
    "London"
  ];

  const $ = (id) => document.getElementById(id);

  const searchForm = $("search-form");
  const cityInput = $("city-input");
  const cityChips = $("city-chips");
  const statusRegion = $("status-region");
  const weatherStage = document.querySelector(".weather-stage");
  const weatherCard = $("weather-card");
  const jsonPanel = $("json-panel");

  const cityName = $("city-name");
  const cityMeta = $("city-meta");
  const localTime = $("local-time");
  const conditionIcon = $("condition-icon");
  const tempValue = $("temp-value");
  const conditionText = $("condition-text");
  const feelsLike = $("feels-like");
  const moodPill = $("mood-pill");
  const moodEmoji = $("mood-emoji");
  const moodLabel = $("mood-label");
  const moodAdvice = $("mood-advice");
  const humidityValue = $("humidity-value");
  const windValue = $("wind-value");
  const uvValue = $("uv-value");
  const cardUpdated = $("card-updated");

  const jsonTabs = Array.from(document.querySelectorAll(".json-tab"));
  const jsonCode = $("json-code");
  const jsonOutput = $("json-output");
  const copyButton = $("copy-button");

  let requestCounter = 0;
  let activeChip = null;
  let currentJsonData = null;
  let currentJsonText = "";
  let currentTab = "formatted";
  let copyResetTimer = null;

  const MOODS = {
    scorching: {
      emoji: "🔥",
      label: "Scorching Mode",
      advice: "Blazing hot — hydrate and stay indoors."
    },
    freeze: {
      emoji: "🥶",
      label: "Freeze Frame",
      advice: "Bone-chilling cold — bundle up tight."
    },
    blissful: {
      emoji: "😎",
      label: "Blissful & Breezy",
      advice: "Textbook perfect weather — go outside."
    },
    sticky: {
      emoji: "💦",
      label: "Sticky Situation",
      advice: "Heavy, humid air — expect some sweat."
    },
    windy: {
      emoji: "🌪️",
      label: "Wild & Windy",
      advice: "Strong gusts — hold onto your hat."
    },
    warm: {
      emoji: "☀️",
      label: "Warm & Sunny",
      advice: "Pleasant warmth, light layers work."
    },
    cool: {
      emoji: "🧥",
      label: "Cool & Crisp",
      advice: "A light jacket will serve you well."
    },
    mild: {
      emoji: "🙂",
      label: "Mild Mood",
      advice: "Nothing extreme — a balanced day ahead."
    }
  };

  function getMood(tempC, humidity, windKph) {
    const temp = Number(tempC);
    const humidityValue = Number(humidity);
    const wind = Number(windKph);

    if (temp >= 36) return MOODS.scorching;
    if (temp <= 8) return MOODS.freeze;
    if (temp >= 20 && temp <= 28 && humidityValue < 60 && wind < 15) return MOODS.blissful;
    if (humidityValue >= 80) return MOODS.sticky;
    if (wind >= 30) return MOODS.windy;
    if (temp > 28) return MOODS.warm;
    if (temp < 20) return MOODS.cool;
    return MOODS.mild;
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function highlightJson(json) {
    const escaped = escapeHtml(json);
    const tokenPattern = /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?)/g;

    return escaped.replace(tokenPattern, (match) => {
      let type = "number";

      if (match.startsWith('"')) {
        type = /:\s*$/.test(match) ? "key" : "string";
      } else if (match === "true" || match === "false") {
        type = "boolean";
      } else if (match === "null") {
        type = "null";
      }

      return `<span class="json-${type}">${match}</span>`;
    });
  }

  function rounded(value) {
    const number = Number(value);
    return Number.isFinite(number) ? String(Math.round(number)) : "—";
  }

  function raw(value) {
    return value === null || value === undefined || value === "" ? "—" : String(value);
  }

  function renderChips() {
    const fragment = document.createDocumentFragment();

    CITIES.forEach((city) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "city-chip";
      chip.dataset.city = city;
      chip.textContent = city;
      chip.setAttribute("aria-pressed", "false");
      chip.addEventListener("click", () => {
        cityInput.value = city;
        setActiveChip(city);
        fetchWeather(city);
      });
      fragment.append(chip);
    });

    cityChips.replaceChildren(fragment);
  }

  function setActiveChip(city) {
    activeChip = city;
    cityChips.querySelectorAll(".city-chip").forEach((chip) => {
      const isActive = chip.dataset.city === city;
      chip.classList.toggle("is-active", isActive);
      chip.setAttribute("aria-pressed", String(isActive));
    });
  }

  function showLoading(city) {
    statusRegion.hidden = false;
    statusRegion.innerHTML = `
      <div class="status-shell">
        <span class="spinner" aria-hidden="true"></span>
        <p>Fetching weather for <strong>${escapeHtml(city)}</strong>…</p>
      </div>
    `;
    weatherCard.classList.add("is-hidden");
    jsonPanel.classList.add("is-hidden");
    weatherStage.setAttribute("aria-busy", "true");
  }

  function showApiError(message) {
    statusRegion.hidden = false;
    statusRegion.innerHTML = `
      <div class="status-shell status-shell--error">
        <span class="error-mark" aria-hidden="true">!</span>
        <p>${escapeHtml(message || "The weather service returned an error.")}</p>
      </div>
    `;
    weatherCard.classList.add("is-hidden");
    jsonPanel.classList.add("is-hidden");
    weatherStage.removeAttribute("aria-busy");
  }

  function showNetworkError() {
    showApiError("Network error — could not reach the weather service.");
  }

  function populateCard(data) {
    const location = data.location || {};
    const current = data.current || {};
    const condition = current.condition || {};

    cityName.textContent = location.name || "Unknown place";

    const locationMeta = [location.region, location.country]
      .filter((part) => typeof part === "string" && part.trim())
      .join(", ");
    cityMeta.textContent = locationMeta;

    localTime.textContent = location.localtime || "—";
    if (location.localtime) {
      localTime.setAttribute("datetime", location.localtime.replace(" ", "T"));
    } else {
      localTime.removeAttribute("datetime");
    }

    tempValue.textContent = rounded(current.temp_c);
    conditionText.textContent = condition.text || "Conditions unavailable";
    feelsLike.textContent = `Feels like ${rounded(current.feelslike_c)}°C`;

    humidityValue.textContent = raw(current.humidity);
    windValue.textContent = raw(current.wind_kph);
    uvValue.textContent = raw(current.uv);

    const mood = getMood(current.temp_c, current.humidity, current.wind_kph);
    moodEmoji.textContent = mood.emoji;
    moodLabel.textContent = mood.label;
    moodAdvice.textContent = mood.advice;
    moodPill.setAttribute("aria-label", `Weather mood: ${mood.label}. ${mood.advice}`);

    if (condition.icon) {
      const iconUrl = condition.icon.startsWith("//")
        ? `https:${condition.icon}`
        : condition.icon;
      conditionIcon.src = iconUrl;
      conditionIcon.alt = condition.text || "Current weather condition";
    } else {
      conditionIcon.removeAttribute("src");
      conditionIcon.alt = "";
      conditionIcon.classList.add("is-missing");
    }

    cardUpdated.textContent = current.last_updated
      ? `Updated ${current.last_updated.split(" ")[1] || ""}`.trim()
      : "";
  }

  function renderJson() {
    if (!currentJsonData) return;

    const indent = currentTab === "formatted" ? 2 : 0;
    currentJsonText = JSON.stringify(currentJsonData, null, indent);
    jsonOutput.innerHTML = highlightJson(currentJsonText);

    const activeTab = jsonTabs.find((tab) => tab.dataset.tab === currentTab);
    if (activeTab) {
      jsonCode.setAttribute("aria-labelledby", activeTab.id);
    }
  }

  function setJsonTab(tabName, { focus = false } = {}) {
    currentTab = tabName;

    jsonTabs.forEach((tab) => {
      const isActive = tab.dataset.tab === tabName;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
      tab.tabIndex = isActive ? 0 : -1;
      if (isActive && focus) tab.focus();
    });

    renderJson();
  }

  function showSuccess(data) {
    currentJsonData = data;
    statusRegion.hidden = true;
    statusRegion.replaceChildren();
    weatherStage.removeAttribute("aria-busy");

    populateCard(data);
    setJsonTab("formatted");

    weatherCard.classList.remove("is-hidden");
    jsonPanel.classList.remove("is-hidden");
  }

  async function fetchWeather(rawCity) {
    const city = String(rawCity || "").trim();
    if (!city) return;

    if (!API_KEY) {
      showApiError("Weather API key is not configured.");
      return;
    }

    const requestId = ++requestCounter;
    showLoading(city);

    let response;
    let data;

    try {
      const endpoint = `${API_BASE}?key=${encodeURIComponent(API_KEY)}&q=${encodeURIComponent(city)}`;
      response = await fetch(endpoint, {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store"
      });

      const responseText = await response.text();
      try {
        data = JSON.parse(responseText);
      } catch {
        if (requestId === requestCounter) showNetworkError();
        return;
      }
    } catch {
      if (requestId === requestCounter) showNetworkError();
      return;
    }

    if (requestId !== requestCounter) return;

    if (!response.ok || (data && data.error)) {
      const apiMessage = data?.error?.message;
      showApiError(apiMessage || `Weather service returned ${response.status}.`);
      return;
    }

    if (!data?.location || !data?.current) {
      showApiError("Unexpected response from the weather service.");
      return;
    }

    showSuccess(data);
  }

  async function copyText(text) {
    if (!text) return false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to the legacy path.
      }
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.append(textarea);
    textarea.select();

    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }

    textarea.remove();
    return copied;
  }

  function resetCopyButton() {
    window.clearTimeout(copyResetTimer);
    copyResetTimer = window.setTimeout(() => {
      copyButton.textContent = "Copy";
      copyButton.classList.remove("is-copied");
    }, 1200);
  }

  function initialize() {
    renderChips();

    searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const city = cityInput.value.trim();
      if (!city) return;

      setActiveChip(null);
      fetchWeather(city);
    });

    cityInput.addEventListener("input", () => {
      if (activeChip && cityInput.value.trim() !== activeChip) {
        setActiveChip(null);
      }
    });

    jsonTabs.forEach((tab) => {
      tab.addEventListener("click", () => setJsonTab(tab.dataset.tab));
    });

    document.querySelector(".json-tabs").addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      setJsonTab(currentTab === "formatted" ? "raw" : "formatted", { focus: true });
    });

    copyButton.addEventListener("click", async () => {
      if (!currentJsonText) return;

      const copied = await copyText(currentJsonText);
      window.clearTimeout(copyResetTimer);
      copyButton.textContent = copied ? "Copied!" : "Copy failed";
      copyButton.classList.toggle("is-copied", copied);
      resetCopyButton();
    });

    conditionIcon.addEventListener("load", () => {
      conditionIcon.classList.remove("is-missing");
    });

    conditionIcon.addEventListener("error", () => {
      conditionIcon.classList.add("is-missing");
    });

    cityInput.value = "Mumbai";
    setActiveChip("Mumbai");
    fetchWeather("Mumbai");
  }

  window.SKYCRED = Object.freeze({ getMood, fetchWeather });

  initialize();
})();
