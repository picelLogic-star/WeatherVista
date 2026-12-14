// --- 1. DOM Elements & Globals ---
const cityInput = document.getElementById("city-input");
const searchForm = document.getElementById("search-form");
const dropdownMenu = document.getElementById("dropdown-menu");
const dropdownList = document.getElementById("dropdown-list");
const geoBtn = document.getElementById("geo-btn");
const unitToggle = document.getElementById("unit-toggle");
const statusMsg = document.getElementById("status-msg");

let currentUnit = "C";
let lastWeatherData = null;
let debounceTimer;
let bannerTimer;

// --- 2. Helper Functions (Formatting & Safe DOM) ---
function formatTemp(tempC) {
    if (tempC === undefined || tempC === null || Number.isNaN(tempC)) return "--°C";
    if (currentUnit === "C") return `${Math.round(tempC)}°C`;
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
}

function formatSunTime(isoString) {
    if (!isoString) return "--:--";
    const date = new Date(isoString);
    return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
    });
}

function getWeatherDetails(code, isDay) {
    const weatherMap = {
        0: { desc: "Clear Sky", icon: isDay ? "☀️" : "🌙" },
        1: { desc: "Mainly Clear", icon: isDay ? "🌤️" : "☁️" },
        2: { desc: "Partly Cloudy", icon: "⛅" },
        3: { desc: "Overcast", icon: "☁️" },
        45: { desc: "Fog", icon: "🌫️" },
        48: { desc: "Rime Fog", icon: "🌫️" },
        51: { desc: "Light Drizzle", icon: "🌦️" },
        53: { desc: "Moderate Drizzle", icon: "🌦️" },
        55: { desc: "Dense Drizzle", icon: "🌧️" },
        61: { desc: "Light Rain", icon: "🌧️" },
        63: { desc: "Moderate Rain", icon: "🌧️" },
        65: { desc: "Heavy Rain", icon: "🌧️" },
        71: { desc: "Light Snow", icon: "❄️" },
        73: { desc: "Moderate Snow", icon: "❄️" },
        75: { desc: "Heavy Snow", icon: "❄️" },
        80: { desc: "Rain Showers", icon: "🌦️" },
        81: { desc: "Heavy Showers", icon: "🌧️" },
        95: { desc: "Thunderstorm", icon: "⛈️" }
    };
    return weatherMap[code] || { desc: "Clear", icon: isDay ? "☀️" : "🌙" };
}

function showBanner(message, type = "info") {
    clearTimeout(bannerTimer);
    statusMsg.textContent = message;
    statusMsg.classList.remove("hidden", "status-info", "status-error");
    statusMsg.classList.add(type === "error" ? "status-error" : "status-info");
    bannerTimer = setTimeout(() => {
        statusMsg.classList.add("hidden");
    }, 4000);
}

// --- 3. API Fetching Functions ---
async function fetchWeather(lat, lon, locationName, subName) {
    try {
        showBanner(`Fetching weather for ${locationName}...`, "info");

        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,surface_pressure,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto`;

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();

        lastWeatherData = data;

        document.getElementById("location-name").textContent = locationName;
        if (document.getElementById("location-sub")) {
            document.getElementById("location-sub").textContent = subName || "Live Atmospheric Telemetry";
        }
        if (document.getElementById("forecast-location-label")) {
            document.getElementById("forecast-location-label").textContent = `Showing 7-day outlook for ${locationName}`;
        }

        renderDashboard(data);
    } catch (error) {
        console.error(error);
        showBanner("Error fetching weather data. Check your internet connection.", "error");
    }
}

async function fetchWeatherByCity(cityName) {
    try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
        const res = await fetch(geoUrl);
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();

        if (data.results && data.results.length > 0) {
            const loc = data.results[0];
            const displayName = loc.country ? `${loc.name}, ${loc.country}` : loc.name;
            fetchWeather(loc.latitude, loc.longitude, displayName, "City Search");
        } else {
            showBanner("City not found. Try a different name.", "error");
        }
    } catch (error) {
        console.error(error);
        showBanner("Error searching for city.", "error");
    }
}

// --- 4. Render Dashboard ---
function renderDashboard(data) {
    const current = data.current;
    const daily = data.daily;
    const hourly = data.hourly;

    if (current.is_day === 0) {
        document.body.classList.add("night-theme");
    } else {
        document.body.classList.remove("night-theme");
    }

    const now = new Date();
    document.getElementById("current-day").textContent = now
        .toLocaleDateString("en-US", { weekday: "long" })
        .toUpperCase();
    document.getElementById("current-date").textContent = now
        .toLocaleDateString("en-US", { month: "long", day: "numeric" })
        .toUpperCase();

    const currentInfo = getWeatherDetails(current.weather_code, current.is_day);
    document.getElementById("current-temp").textContent = formatTemp(current.temperature_2m);
    document.getElementById("current-icon").textContent = currentInfo.icon;
    document.getElementById("current-condition").textContent = currentInfo.desc;

    document.getElementById("uv-index").textContent =
        daily.uv_index_max && daily.uv_index_max[0] !== undefined
            ? Math.round(daily.uv_index_max[0])
            : "--";
    document.getElementById("wind-speed").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
    document.getElementById("humidity").textContent = `${current.relative_humidity_2m}%`;
    document.getElementById("pressure").textContent = `${Math.round(current.surface_pressure)} hPa`;
    document.getElementById("feels-like").textContent = formatTemp(current.apparent_temperature);

    document.getElementById("sunrise-time").textContent = formatSunTime(daily.sunrise[0]);
    document.getElementById("sunset-time").textContent = formatSunTime(daily.sunset[0]);

    document.getElementById("today-max").textContent = formatTemp(daily.temperature_2m_max[0]);
    document.getElementById("today-min").textContent = formatTemp(daily.temperature_2m_min[0]);
    const todayInfo = getWeatherDetails(daily.weather_code[0], 1);
    document.getElementById("today-desc").textContent = todayInfo.desc;
    document.getElementById("today-icon").textContent = todayInfo.icon;

    document.getElementById("tmrw-max").textContent = formatTemp(daily.temperature_2m_max[1]);
    document.getElementById("tmrw-min").textContent = formatTemp(daily.temperature_2m_min[1]);
    const tmrwInfo = getWeatherDetails(daily.weather_code[1], 1);
    document.getElementById("tmrw-desc").textContent = tmrwInfo.desc;
    document.getElementById("tmrw-icon").textContent = tmrwInfo.icon;

    const setDaypart = (hourIndex, prefix) => {
        if (hourly.temperature_2m[hourIndex] !== undefined) {
            const info = getWeatherDetails(
                hourly.weather_code[hourIndex],
                hourIndex > 6 && hourIndex < 18 ? 1 : 0
            );
            document.getElementById(`${prefix}-icon`).textContent = info.icon;
            document.getElementById(`${prefix}-temp`).textContent = formatTemp(hourly.temperature_2m[hourIndex]);
            document.getElementById(`${prefix}-desc`).textContent = info.desc;
        }
    };
    setDaypart(9, "morning");
    setDaypart(15, "afternoon");
    setDaypart(20, "evening");

    const miniHourlyList = document.getElementById("mini-hourly-list");
    const hourlyStrip = document.getElementById("hourly-strip");
    miniHourlyList.innerHTML = "";
    hourlyStrip.innerHTML = "";

    const currentHour = now.getHours();

    for (let i = currentHour; i < currentHour + 8; i++) {
        if (i >= hourly.time.length) break;
        const hourOfDay = new Date(hourly.time[i]).getHours();
        const timeLabel = new Date(hourly.time[i]).toLocaleTimeString("en-US", {
            hour: "numeric",
            hour12: true
        });
        const temp = formatTemp(hourly.temperature_2m[i]);
        const icon = getWeatherDetails(hourly.weather_code[i], hourOfDay > 6 && hourOfDay < 18 ? 1 : 0).icon;

        const miniItem = document.createElement("div");
        miniItem.className = "mini-item";

        const timeSpan = document.createElement("span");
        timeSpan.style.cssText = "opacity:0.8; font-size:0.72rem;";
        timeSpan.textContent = timeLabel;

        const iconSpan = document.createElement("span");
        iconSpan.style.fontSize = "1.25rem";
        iconSpan.textContent = icon;

        const tempStrong = document.createElement("strong");
        tempStrong.textContent = temp;

        miniItem.append(timeSpan, iconSpan, tempStrong);
        miniHourlyList.appendChild(miniItem);
    }

    for (let i = currentHour; i < currentHour + 24; i += 3) {
        if (i >= hourly.time.length) break;
        const hourOfDay = new Date(hourly.time[i]).getHours();
        const timeLabel = new Date(hourly.time[i]).toLocaleTimeString("en-US", {
            hour: "numeric",
            hour12: true
        });
        const temp = formatTemp(hourly.temperature_2m[i]);
        const icon = getWeatherDetails(hourly.weather_code[i], hourOfDay > 6 && hourOfDay < 18 ? 1 : 0).icon;

        const hourCol = document.createElement("div");
        hourCol.className = "hour-col";

        const timeSpan = document.createElement("span");
        timeSpan.style.cssText = "font-size:0.75rem; opacity:0.8;";
        timeSpan.textContent = timeLabel;

        const iconSpan = document.createElement("span");
        iconSpan.style.fontSize = "1.35rem";
        iconSpan.textContent = icon;

        const tempSpan = document.createElement("span");
        tempSpan.style.fontWeight = "600";
        tempSpan.textContent = temp;

        hourCol.append(timeSpan, iconSpan, tempSpan);
        hourlyStrip.appendChild(hourCol);
    }

    const sevenDayEl = document.getElementById("seven-day-grid");
    sevenDayEl.innerHTML = "";

    for (let d = 0; d < 7; d++) {
        if (!daily.time[d]) break;

        const dateObj = new Date(`${daily.time[d]}T00:00:00`);
        const dayShort =
            d === 0
                ? "TODAY"
                : dateObj.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase();
        const dateLabel = dateObj.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric"
        });
        const dayInfo = getWeatherDetails(daily.weather_code[d], 1);

        const dayCol = document.createElement("div");
        dayCol.className = "day-col";

        const dayNameDiv = document.createElement("div");
        dayNameDiv.className = "day-name";
        dayNameDiv.textContent = dayShort;

        const dateSmallDiv = document.createElement("div");
        dateSmallDiv.className = "day-date-small";
        dateSmallDiv.textContent = dateLabel;

        const iconDiv = document.createElement("div");
        iconDiv.className = "day-icon";
        iconDiv.textContent = dayInfo.icon;

        const tempsDiv = document.createElement("div");
        tempsDiv.className = "day-temps";

        const maxStrong = document.createElement("strong");
        maxStrong.textContent = formatTemp(daily.temperature_2m_max[d]);

        const minSpan = document.createElement("span");
        minSpan.textContent = formatTemp(daily.temperature_2m_min[d]);

        tempsDiv.append(maxStrong, minSpan);
        dayCol.append(dayNameDiv, dateSmallDiv, iconDiv, tempsDiv);
        sevenDayEl.appendChild(dayCol);
    }

    dropdownMenu.classList.add("hidden");
}

// --- 5. Location Logic ---
function initLocation() {
    fetchWeather(33.6844, 73.0479, "Islamabad, Pakistan", "Default Location");

    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                try {
                    const revRes = await fetch(
                        `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
                    );
                    const rev = await revRes.json();
                    const city = rev.city || rev.locality || "Your Location";
                    const country = rev.countryName || "";
                    const displayName = country ? `${city}, ${country}` : city;

                    fetchWeather(latitude, longitude, displayName, "GPS Detected");
                } catch (e) {
                    fetchWeather(latitude, longitude, "Your GPS Location", "GPS Detected");
                }
            },
            () => {
                console.log("GPS permission denied or failed.");
            },
            { timeout: 6000 }
        );
    }
}

// --- 6. Event Listeners ---
cityInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    const val = cityInput.value.trim();

    if (!val) {
        dropdownMenu.classList.add("hidden");
        return;
    }

    debounceTimer = setTimeout(async () => {
        try {
            const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(val)}&count=5&language=en&format=json`;
            const res = await fetch(geoUrl);
            const data = await res.json();

            if (data.results && data.results.length > 0) {
                dropdownList.innerHTML = "";
                data.results.forEach((city) => {
                    const li = document.createElement("li");
                    li.className = "dropdown-item";

                    const leftSpan = document.createElement("span");
                    const badgeSpan = document.createElement("span");
                    badgeSpan.className = "alpha-badge";
                    badgeSpan.textContent = (city.name?.[0] || "?").toUpperCase();

                    leftSpan.append(badgeSpan, document.createTextNode(city.name || ""));

                    const countrySpan = document.createElement("span");
                    countrySpan.className = "country-tag";
                    countrySpan.textContent = city.country || "";

                    li.append(leftSpan, countrySpan);

                    li.addEventListener("click", () => {
                        cityInput.value = city.name || "";
                        dropdownMenu.classList.add("hidden");
                        const fullLabel = city.country ? `${city.name}, ${city.country}` : city.name;
                        fetchWeather(city.latitude, city.longitude, fullLabel, "Searched Location");
                    });
                    dropdownList.appendChild(li);
                });
                dropdownMenu.classList.remove("hidden");
            } else {
                dropdownMenu.classList.add("hidden");
            }
        } catch (e) {
            console.error("Search error", e);
        }
    }, 500);
});

searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = cityInput.value.trim();
    if (val) {
        fetchWeatherByCity(val);
    }
});

document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrapper")) {
        dropdownMenu.classList.add("hidden");
    }
});

geoBtn.addEventListener("click", () => {
    showBanner("Detecting your location...", "info");
    initLocation();
});

unitToggle.addEventListener("click", () => {
    currentUnit = currentUnit === "C" ? "F" : "C";
    unitToggle.textContent = `°${currentUnit}`;

    if (lastWeatherData) {
        renderDashboard(lastWeatherData);
    }
});

// --- 7. Start App ---
initLocation();