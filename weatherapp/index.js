const ddlUnits = document.querySelector("#ddlUnits");
const ddlDay = document.querySelector("#ddlDay");
const txtSearch = document.querySelector("#txtSearch");
const btnSearch = document.querySelector("#btnSearch");
const dvCityCountry = document.querySelector("#dvCityCountry");
const dvCurrDate = document.querySelector("#dvCurrDate");
const dvCurrTemp = document.querySelector("#dvCurrTemp");
const pFeelsLike = document.querySelector("#pFeelsLike");
const pHumidity = document.querySelector("#pHumidity");
const pWind = document.querySelector("#pWind");
const pPrecipitation = document.querySelector("#pPrecipitation");

let cityName, countryName, weatherData;

// Try to get current user location on load
function getUserLocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        let lat = position.coords.latitude;
        let lon = position.coords.longitude;
        getWeatherData(lat, lon);
        getLocationName(lat, lon); // reverse geocode
      },
      (error) => {
        console.error("Geolocation error:", error.message);
        // fallback default
        txtSearch.value = "Berlin";
        getGeoData();
      }
    );
  } else {
    console.error("Geolocation not supported");
    txtSearch.value = "Berlin";
    getGeoData();
  }
}

// Reverse geocode coordinates → City + Country
async function getLocationName(lat, lon) {
  const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
  try {
    const response = await fetch(url);
    const result = await response.json();

    let city = result.address.city || result.address.town || result.address.village || "";
    let country = result.address.country_code ? result.address.country_code.toUpperCase() : "";

    let dateOptions = {
      year: "numeric",
      month: "short",
      day: "numeric",
      weekday: "long",
    };
    let currDate = new Intl.DateTimeFormat("en-US", dateOptions).format(new Date());

    dvCityCountry.textContent = `${city}, ${country}`;
    dvCurrDate.textContent = currDate;
  } catch (err) {
    console.error("Reverse geocoding failed:", err.message);
  }
}

// Get lat or lon from city search
async function getGeoData() {
  let search = txtSearch.value;
  if (!search) return;

  const url = `https://nominatim.openstreetmap.org/search?q=${search}&format=jsonv2&addressdetails=1`;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Response status: ${response.status}`);

    const result = await response.json();
    if (!result.length) throw new Error("Location not found");

    let lat = result[0].lat;
    let lon = result[0].lon;

    loadLocationData(result);
    getWeatherData(lat, lon);
  } catch (error) {
    console.error(error.message);
  }
}

// Show city and country from search
function loadLocationData(locationData) {
  let location = locationData[0].address;
  cityName = location.city || location.town || location.village || "";
  countryName = location.country_code.toUpperCase();

  let dateOptions = {
    year: "numeric",
    month: "short",
    day: "numeric",
    weekday: "long",
  };
  let currDate = new Intl.DateTimeFormat("en-US", dateOptions).format(new Date());

  dvCityCountry.textContent = `${cityName}, ${countryName}`;
  dvCurrDate.textContent = currDate;
}

//  Fetch weather from Open-Meteo
async function getWeatherData(lat, lon) {
  let tempUnit = "celsius";
  let windUnit = "kmh";
  let precipUnit = "mm";

  if (ddlUnits.value === "F") {
    tempUnit = "fahrenheit";
    windUnit = "mph";
    precipUnit = "inch";
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&hourly=temperature_2m,weather_code&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,precipitation,wind_speed_10m&wind_speed_unit=${windUnit}&temperature_unit=${tempUnit}&precipitation_unit=${precipUnit}`;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Response status: ${response.status}`);

    weatherData = await response.json();

    loadCurrentWeather(weatherData);
    loadDailyForecast(weatherData);
    loadHourlyForecast(weatherData);
  } catch (error) {
    console.error(error.message);
  }
}

//  Load current weather
function loadCurrentWeather() {
  dvCurrTemp.textContent = Math.round(weatherData.current.temperature_2m);
  pFeelsLike.textContent = Math.round(weatherData.current.apparent_temperature);
  pHumidity.textContent = weatherData.current.relative_humidity_2m;
  pWind.textContent = `${weatherData.current.wind_speed_10m} ${weatherData.current_units.wind_speed_10m.replace("mp/h", "mph")}`;
  pPrecipitation.textContent = `${weatherData.current.precipitation} ${weatherData.current_units.precipitation.replace("inch", "in")}`;
}

//  7-day forecast
function loadDailyForecast() {
  let daily = weatherData.daily;

  for (let i = 0; i < 7; i++) {
    let date = new Date(daily.time[i]);
    let dayOfWeek = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
    let dvForecastDay = document.querySelector(`#dvForecastDay${i + 1}`);
    let weatherCodeName = getWeatherCodeName(daily.weather_code[i]);
    let dailyHigh = Math.round(daily.temperature_2m_max[i]) + "°";
    let dailyLow = Math.round(daily.temperature_2m_min[i]) + "°";

    dvForecastDay.innerHTML = ""; // clear before inserting

    addDailyElement("p", "daily__day-title", dayOfWeek, "", dvForecastDay, "afterbegin");
    addDailyElement("img", "daily__day-icon", "", weatherCodeName, dvForecastDay, "beforeend");
    addDailyElement("div", "daily__day-temps", "", "", dvForecastDay, "beforeend");

    let dvDailyTemps = document.querySelector(`#dvForecastDay${i + 1} .daily__day-temps`);
    addDailyElement("p", "daily__day-high", dailyHigh, "", dvDailyTemps, "afterbegin");
    addDailyElement("p", "daily__day-low", dailyLow, "", dvDailyTemps, "beforeend");
  }
}

// 24-hour forecast
function loadHourlyForecast() {
  let dayIndex = parseInt(ddlDay.value, 10);
  let firstHour = 24 * dayIndex;
  let lastHour = 24 * (dayIndex + 1) - 1;
  let weatherCodes = weatherData.hourly.weather_code;
  let temps = weatherData.hourly.temperature_2m;
  let hours = weatherData.hourly.time;
  let id = 1;

  for (let h = firstHour; h <= lastHour; h++) {
    let weatherCodeName = getWeatherCodeName(weatherCodes[h]);
    let temp = Math.round(temps[h]) + "°";
    let hour = new Date(hours[h]).toLocaleString("en-US", { hour: "numeric", hour12: true });
    let dvForecastHour = document.querySelector(`#dvForecastHour${id}`);

    dvForecastHour.innerHTML = "";

    addDailyElement("img", "hourly__hour-icon", "", weatherCodeName, dvForecastHour, "afterbegin");
    addDailyElement("p", "hourly__hour-time", hour, "", dvForecastHour, "beforeend");
    addDailyElement("p", "hourly__hour-temp", temp, "", dvForecastHour, "beforeend");

    id++;
  }
}

// Utility for daily/hourly icons & text
function addDailyElement(tag, className, content, weatherCodeName, parentElement, position) {
  const newElement = document.createElement(tag);
  newElement.setAttribute("class", className);
  if (content !== "") {
    const newContent = document.createTextNode(content);
    newElement.appendChild(newContent);
  }
  if (tag === "img") {
    newElement.setAttribute("src", `./assets/images/icon-${weatherCodeName}.webp`);
    newElement.setAttribute("alt", weatherCodeName);
    newElement.setAttribute("width", "64");
    newElement.setAttribute("height", "64");
  }
  parentElement.insertAdjacentElement(position, newElement);
}

//  Weather code → icon name
function getWeatherCodeName(code) {
  const weatherCodes = {
    0: "sunny",
    1: "partly-cloudy",
    2: "partly-cloudy",
    3: "overcast",
    45: "fog",
    48: "fog",
    51: "drizzle",
    53: "drizzle",
    55: "drizzle",
    56: "drizzle",
    57: "drizzle",
    61: "rain",
    63: "rain",
    65: "rain",
    66: "rain",
    67: "rain",
    80: "rain",
    81: "rain",
    82: "rain",
    71: "snow",
    73: "snow",
    75: "snow",
    77: "snow",
    85: "snow",
    86: "snow",
    95: "storm",
    96: "storm",
    99: "storm",
  };
  return weatherCodes[code] || "sunny";
}

//  Populate dropdown for hourly forecast
function populateDayOfWeek() {
  let currDate = new Date();
  for (let i = 0; i < 7; i++) {
    let currDay = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(currDate);
    const newOption = document.createElement("option");
    newOption.setAttribute("class", "hourly__select-day");
    newOption.setAttribute("value", i);
    newOption.textContent = currDay;
    ddlDay.insertAdjacentElement("beforeend", newOption);
    currDate.setDate(currDate.getDate() + 1);
  }
}

// Init
populateDayOfWeek();
getUserLocation();

btnSearch.addEventListener("click", getGeoData);
ddlUnits.addEventListener("change", getGeoData);
ddlDay.addEventListener("change", loadHourlyForecast);

const chatWindow = document.querySelector("#chatWindow");
const chatInput = document.querySelector("#chatInput");
const chatSend = document.querySelector("#chatSend");

// Display messages in chat window
function addMessage(text, sender = "bot") {
  const msg = document.createElement("div");
  msg.classList.add("chatbot__message", sender);
  msg.textContent = text;
  chatWindow.appendChild(msg);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

/////////////////////////////////////////////////////////
