const navigation = document.getElementById("main-links");
const menu = document.querySelector(".menu-button");
const masthead = navigation.closest(".mast");
const chapters = [...navigation.querySelectorAll('a[href^="#"]')].map(link => ({
  link,
  section: document.querySelector(link.hash === "#companion" ? "#lifrio-ai" : link.hash)
}));

function setNavigation(open) {
  navigation.toggleAttribute("data-open", open);
  menu.setAttribute("aria-expanded", String(open));
  menu.querySelector(".menu-word").textContent = open ? "Close" : "Menu";
}

menu.addEventListener("click", () => setNavigation(menu.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", () => setNavigation(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navigation.hasAttribute("data-open")) {
    setNavigation(false);
    menu.focus();
  }
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".mast") && navigation.hasAttribute("data-open")) setNavigation(false);
});
window.matchMedia("(max-width: 720px)").addEventListener("change", () => setNavigation(false));

const places = {
  japan: {
    place: "Shiratani Ravine", region: "Yakushima, Japan", number: "01",
    latitude: "30.380° N", longitude: "130.574° E", file: "Yakushima",
    landscape: "A mossy stream winds past ancient Japanese cedars.",
    message: "I found a cedar older than the path. I sat there long enough to hear the stream again."
  },
  botswana: {
    place: "Chief’s Island", region: "Okavango Delta, Botswana", number: "02",
    latitude: "19.249° S", longitude: "23.038° E", file: "Okavango",
    landscape: "Golden reeds and a broad acacia stand beside the water on Chief’s Island.",
    message: "A reed brushed the side of my canoe. I put my paddle across my knees and let the water carry me a little."
  },
  switzerland: {
    place: "Lake Brienz", region: "Bernese Oberland, Switzerland", number: "03",
    latitude: "46.734° N", longitude: "8.011° E", file: "Lake-Brienz",
    landscape: "Turquoise Lake Brienz stretches between green foothills and snowy Alpine peaks.",
    message: "I meant to sketch the mountains. The lake turned such a peculiar blue that I spent the whole page on the water."
  },
  peru: {
    place: "Pisac", region: "Sacred Valley, Peru", number: "04",
    latitude: "13.408° S", longitude: "71.844° W", file: "Pisac",
    landscape: "Stepped terraces climb a green hillside above the Sacred Valley.",
    message: "I tried counting the terraces on the hillside. Lost my place twice. I’m sending you the view instead."
  }
};

const card = document.getElementById("field-postcard");
const front = document.getElementById("card-front");
const back = document.getElementById("card-back");
const turn = document.getElementById("turn-card");
const scene = document.getElementById("card-landscape");
const status = document.getElementById("postcard-status");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const heroPhoto = document.querySelector(".hero-photo");
if (heroPhoto && !reduced.matches) {
  heroPhoto.decode().then(() => {
    heroPhoto.parentElement.setAttribute("data-sweep", "");
  }).catch(() => {});
}
const save = document.getElementById("save-postcard");
let current = "japan";
let requestedPlace = current;
let reading = false;

function paperMotion() {
  if (!window.gsap || reduced.matches) return;
  window.gsap.fromTo(card, {rotation: -1.2, y: 5}, {rotation: 1.1, y: 0, duration: .46, ease: "power2.out", overwrite: true, clearProps:"transform"});
}

function setFace(showLetter) {
  reading = showLetter;
  front.hidden = reading;
  back.hidden = !reading;
  turn.setAttribute("aria-pressed", String(reading));
  turn.querySelector("span").textContent = reading ? "See the landscape" : "Read the postcard";
}

async function showPlace(key) {
  requestedPlace = key;
  const next = new Image();
  next.src = "media/journey-" + key + ".webp";
  try {
    await next.decode();
  } catch {
    if (requestedPlace === key) status.textContent = "This postcard could not load. Try again.";
    return;
  }
  if (requestedPlace !== key) return;
  current = key;
  const place = places[key];
  for (const choice of document.querySelectorAll("[data-place]")) {
    choice.setAttribute("aria-pressed", String(choice.dataset.place === key));
  }
  scene.src = next.src;
  scene.alt = place.landscape;
  document.getElementById("card-number").textContent = "No. " + place.number + " / 04";
  document.getElementById("card-place").textContent = place.place;
  document.getElementById("card-region").textContent = place.region;
  document.getElementById("card-coords").replaceChildren(place.latitude, document.createElement("br"), place.longitude);
  document.getElementById("postcard-message").textContent = place.message;
  save.href = "media/postcard-" + key + ".jpg";
  save.download = "Lifrio-" + place.file + ".jpg";
  setFace(false);
  status.textContent = "Postcard from " + place.place + ", " + place.region + ".";
  paperMotion();
}

for (const choice of document.querySelectorAll("[data-place]")) {
  choice.addEventListener("click", () => showPlace(choice.dataset.place));
}
turn.addEventListener("click", () => {
  setFace(!reading);
  const place = places[current];
  status.textContent = reading ? place.message : place.landscape;
  paperMotion();
});
const product = document.getElementById("product-view");
// End at the last plotted sample, when the high UV alert is visible.
const uvReadings = [96, 108, 126, 118, 216, 478, 664, 700];
const uvStates = {
  shade: {minute:2, label:"In shade", caption:"The sensor picks up less UV in shade."},
  sun: {minute:uvReadings.length - 1, label:"In sunlight", caption:"The signal rises as sunlight reaches the sensor."}
};
const uvButtons = document.querySelectorAll("[data-uv]");
const chartElement = document.querySelector(".daylight-chart");
const uvSection = chartElement.closest("#uv");
const uvLayout = chartElement.closest(".daylight-layout");
const uvTrack = uvLayout.closest(".uv-track");
const mobileUV = matchMedia("(max-width: 720px)");
let manualUV = false;
let uvManualScrollY = 0;
let uvFrame;
let uvMinute = uvStates.shade.minute;
const demoUVThreshold = 650;
const chartX = minute => 36 + 486 * minute / (uvReadings.length - 1);
const chartY = mv => 142 - 124 * mv / 800;
const uvPlot = chartElement.querySelector(".uv-plot");
const uvLine = uvPlot.querySelector(".uv-line");
const uvArea = uvPlot.querySelector(".uv-area");
const uvMarker = document.getElementById("uv-marker");
const uvGuide = document.getElementById("uv-guide");
const uvReveal = document.getElementById("uv-reveal");
const uvWarning = document.getElementById("uv-warning");
const uvCaption = document.getElementById("uv-caption");
const uvAnnouncement = document.getElementById("uv-announcement");

function makeUVRun(start, end) {
  const yAt = index => chartY(uvReadings[index]);
  // Adjacent slopes of opposite signs meet at zero so the curve cannot overshoot its samples.
  function slope(index) {
    if (index === start) return yAt(index + 1) - yAt(index);
    if (index === end) return yAt(index) - yAt(index - 1);
    const left = yAt(index) - yAt(index - 1);
    const right = yAt(index + 1) - yAt(index);
    return left * right > 0 ? 2 * left * right / (left + right) : 0;
  }
  const segments = [];
  let line = `M${chartX(start)} ${yAt(start)}`;
  for (let index = start; index < end; index++) {
    const y0 = yAt(index), y1 = yAt(index + 1);
    const c0 = y0 + slope(index) / 3, c1 = y1 - slope(index + 1) / 3;
    segments.push({y0, c0, c1, y1});
    line += ` C${chartX(index + 1/3)} ${c0} ${chartX(index + 2/3)} ${c1} ${chartX(index + 1)} ${y1}`;
  }
  return {line, area: `${line} L${chartX(end)} 142 L${chartX(start)} 142Z`, segments};
}

const uvContinuous = makeUVRun(0, uvReadings.length - 1);
uvLine.setAttribute("d", uvContinuous.line);
uvArea.setAttribute("d", uvContinuous.area);

function selectUV(key, position = uvStates[key].minute) {
  const {label, caption} = uvStates[key];
  const minute = Math.floor(position);
  const index = Math.min(minute, uvContinuous.segments.length - 1), t = position - index, u = 1 - t;
  const {y0, c0, c1, y1} = uvContinuous.segments[index];
  const y = u ** 3 * y0 + 3 * u ** 2 * t * c0 + 3 * u * t ** 2 * c1 + t ** 3 * y1;
  const mv = Math.round((142 - y) * 800 / 124);
  const x = chartX(position);
  const high = mv >= demoUVThreshold;
  uvMinute = position;
  chartElement.dataset.uvProgress = String((position - uvStates.shade.minute) / (uvStates.sun.minute - uvStates.shade.minute));
  uvReveal.setAttribute("width", x - 34);
  uvMarker.setAttribute("transform", `translate(${x} ${y})`);
  uvGuide.setAttribute("d", `M0 ${18-y}V${142-y}`);
  document.getElementById("uv-context").textContent = key === "sun" && position < 5 ? "Moving into sunlight" : label;
  document.getElementById("uv-number").textContent = String(mv);
  document.getElementById("uv-time").textContent = "10:" + String(minute).padStart(2, "0");
  uvCaption.textContent = caption;
  uvCaption.hidden = high;
  if (uvWarning.hidden === high) {
    uvWarning.hidden = !high;
    uvAnnouncement.textContent = high ? "High UV signal." : "";
  }
  chartElement.toggleAttribute("data-uv-high", high);
  for (const item of uvButtons) item.setAttribute("aria-pressed", String(item.dataset.uv === key));
}
selectUV("shade");
function restoreUVScroll() {
  if (!manualUV) return;
  cancelAnimationFrame(uvFrame);
  manualUV = false;
  chartElement.removeAttribute("data-uv-manual");
}
const clampProgress = value => Math.max(0, Math.min(1, value));
let chapterFrame = 0;
let uvPinTop = 0;

function paintChapters() {
  chapterFrame = 0;
  const mast = masthead.getBoundingClientRect();
  const readingLine = mast.bottom + (innerHeight - mast.bottom) * .23;
  let current;
  for (const chapter of chapters) {
    if (chapter.section.getBoundingClientRect().top <= readingLine) current = chapter.link;
  }
  if (document.querySelector(".company").getBoundingClientRect().top <= readingLine) current = undefined;
  for (const {link} of chapters) {
    if (link === current) {
      if (!link.hasAttribute("aria-current")) link.setAttribute("aria-current", "location");
    } else if (link.hasAttribute("aria-current")) link.removeAttribute("aria-current");
  }

  if (reduced.matches) return;
  const sectionBox = uvSection.getBoundingClientRect();
  const pinnedUV = uvSection.hasAttribute("data-uv-pin");
  let progress, active = false;
  if (pinnedUV) {
    const distance = uvTrack.offsetHeight - uvLayout.offsetHeight;
    const travelled = uvPinTop - uvTrack.getBoundingClientRect().top;
    // Keep the rise short and use the remaining sticky travel to read the completed result.
    const riseDistance = Math.max(160, Math.min(230, innerHeight * .25));
    progress = clampProgress((travelled - 14) / riseDistance);
    active = travelled >= 0 && travelled < distance;
    if (manualUV && (sectionBox.bottom < mast.bottom || sectionBox.top >= innerHeight)) restoreUVScroll();
  } else {
    const box = chartElement.getBoundingClientRect();
    const position = (innerHeight - box.top) / (innerHeight + box.height);
    progress = clampProgress((position - .46) / .20);
    if (Math.abs(scrollY - uvManualScrollY) > 48) restoreUVScroll();
  }

  uvSection.toggleAttribute("data-uv-in-progress", active);
  const minute = uvStates.shade.minute + progress * (uvStates.sun.minute - uvStates.shade.minute);
  if (!manualUV && minute !== uvMinute) selectUV(progress ? "sun" : "shade", minute);
}

function scheduleChapters() {
  if (!chapterFrame) chapterFrame = requestAnimationFrame(paintChapters);
}

function sizeUVScene() {
  uvPinTop = masthead.offsetHeight + 12;
  uvLayout.style.setProperty("--uv-pin-top", uvPinTop + "px");
  uvSection.toggleAttribute("data-uv-pin", mobileUV.matches && !reduced.matches &&
    uvLayout.offsetHeight + uvPinTop + 12 <= innerHeight);
  if (reduced.matches) uvSection.removeAttribute("data-uv-in-progress");
  scheduleChapters();
}

if ("ResizeObserver" in window) {
  const geometry = new ResizeObserver(sizeUVScene);
  geometry.observe(uvLayout);
  geometry.observe(masthead);
}
window.addEventListener("scroll", scheduleChapters, {passive:true});
window.addEventListener("resize", sizeUVScene);
reduced.addEventListener("change", sizeUVScene);
sizeUVScene();
for (const button of uvButtons) {
  button.addEventListener("click", () => {
    manualUV = true;
    uvManualScrollY = window.scrollY;
    chartElement.setAttribute("data-uv-manual", "");
    cancelAnimationFrame(uvFrame);
    const key = button.dataset.uv;
    if (key !== "sun" || reduced.matches) {
      selectUV(key);
      if (key === "shade") uvAnnouncement.textContent = "In shade, 126 millivolts.";
      return;
    }
    const end = uvStates.sun.minute;
    const from = uvMinute >= end ? uvStates.shade.minute : uvMinute;
    const started = performance.now();
    function rise(now) {
      const progress = Math.min(1, (now - started) / 1550);
      const position = from + (end - from) * (progress * progress * (3 - 2 * progress));
      selectUV("sun", reduced.matches ? end : position);
      if (progress < 1 && !reduced.matches) uvFrame = requestAnimationFrame(rise);
    }
    uvFrame = requestAnimationFrame(rise);
  });
}
const finishButtons = [...document.querySelectorAll("[data-sensor-finish]")];
// Blend already decoded case photos at a fixed scale and position.
function changePlate(image, next) {
  const frame = image.parentElement;
  frame.querySelector(".image-wipe")?.remove();
  if (!reduced.matches && image.animate && image.complete && image.naturalWidth && image.src !== next.src) {
    const outgoing = document.createElement("img");
    outgoing.src = image.currentSrc;
    outgoing.alt = "";
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.className = "image-wipe";
    frame.append(outgoing);
    const dissolve = outgoing.animate([{opacity:1},{opacity:0}],
      {duration:240, easing:"ease-out", fill:"forwards"});
    const finish = () => outgoing.remove();
    dissolve.onfinish = dissolve.oncancel = finish;
  }
  image.src = next.src;
}
let requestedFinish = "black";
const explodedToggle = document.querySelector(".exploded-toggle");
const sensorHotspots = document.querySelector(".sensor-hotspots");
const hotspots = [...sensorHotspots.querySelectorAll("button")];
const productWindow = product.parentElement;
const explodedImage = document.getElementById("hardware-exploded");
let pinned = null;
let preview = null;
function paintSensorHotspot() {
  const active = preview || pinned;
  hotspots.forEach(button => {
    button.toggleAttribute("data-active", button === active);
    button.setAttribute("aria-pressed", String(button === pinned));
  });
}
function clearSensorHotspot() {
  pinned = preview = null;
  paintSensorHotspot();
}
for (const button of hotspots) {
  button.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    preview = button;
    paintSensorHotspot();
  });
  function stopPreview() {
    if (preview !== button) return;
    preview = null;
    paintSensorHotspot();
  }
  button.addEventListener("pointerleave", stopPreview);
  button.addEventListener("blur", stopPreview);
  button.addEventListener("focus", () => {
    preview = button;
    paintSensorHotspot();
  });
  button.addEventListener("click", () => {
    pinned = pinned === button ? null : button;
    preview = null;
    paintSensorHotspot();
  });
}
document.addEventListener("pointerdown", event => {
  if (!sensorHotspots.contains(event.target)) clearSensorHotspot();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") clearSensorHotspot();
});
explodedToggle.hidden = false;
function showExploded(expanded) {
  productWindow.toggleAttribute("data-exploded", expanded);
  explodedToggle.setAttribute("aria-pressed", String(expanded));
  explodedImage.setAttribute("aria-hidden", String(!expanded));
  product.setAttribute("aria-hidden", String(expanded));
  clearSensorHotspot();
  sensorHotspots.hidden = expanded;
}

explodedToggle.addEventListener("click", async () => {
  const selected = finishButtons.find(button => button.getAttribute("aria-pressed") === "true");
  if (requestedFinish === "exploded" || productWindow.hasAttribute("data-exploded")) {
    requestedFinish = selected.dataset.sensorFinish;
    showExploded(false);
    return;
  }
  requestedFinish = "exploded";
  explodedImage.loading = "eager";
  try {
    await explodedImage.decode();
    if (requestedFinish === "exploded") showExploded(true);
  } catch {
    if (requestedFinish === "exploded") requestedFinish = selected.dataset.sensorFinish;
  }
});
for (const button of finishButtons) {
  button.addEventListener("click", async () => {
    const finish = button.dataset.sensorFinish;
    requestedFinish = finish;
    try {
      const next = new Image();
      next.src = "media/sensor-" + finish + ".webp?v=flush-button";
      await next.decode();
      if (requestedFinish !== finish) return;
      showExploded(false);
      product.src = next.src;
      product.alt = button.textContent + " Cadence sensor body. Its smooth matte face has a status light, UV window and round button.";
      for (const option of finishButtons) option.setAttribute("aria-pressed", String(option === button));
    } catch {
      // Keep the last loaded finish selected; the same button can be retried.
    }
  });
}

const wearGallery = document.querySelector(".wear-gallery");
const wearImage = wearGallery.querySelector("img");
const wearViews = {
  assembly:["hardware-drawing.webp", "The sensor, assembled side profile and separate magnetic base at a common scale."],
  back:["sensor-back.webp", "Four flat gold contacts on the raised rail at the back of the sensor."],
  base:["clip-base.webp", "Four spring pins inside the magnetic clip base, with USB-C on its side."]
};
let requestedView = "base";
wearGallery.querySelector(".wear-switch").hidden = false;
for (const button of wearGallery.querySelectorAll("button")) {
  button.addEventListener("click", async () => {
    requestedView = button.dataset.view;
    const [file, description] = wearViews[button.dataset.view];
    const next = new Image();
    next.src = "media/" + file;
    try {
      await next.decode();
      if (requestedView !== button.dataset.view) return;
      const film = {assembly:"", back:"detail-back", base:"detail-clip"}[requestedView];
      wearImage.parentElement.dispatchEvent(new CustomEvent("changefilm", {detail:film}));
      wearImage.src = next.src;
      wearImage.alt = description;
      wearGallery.querySelector("figcaption").textContent = description;
      for (const option of wearGallery.querySelectorAll("button")) option.setAttribute("aria-pressed", String(option === button));
    } catch {
      if (requestedView === button.dataset.view) wearGallery.querySelector("figcaption").textContent = "This view could not load. Try again.";
    }
  });
}

if (window.gsap) {
  const motion = window.gsap.matchMedia();
  motion.add("(prefers-reduced-motion: no-preference)", () => {
    const postcard = document.querySelector(".card-scene");
    const landscape = postcard.querySelector("img");
    const desk = document.querySelector(".postcard-area");
    const paper = document.querySelector(".paper-arrival");
    const closing = document.querySelector(".company");

    const visible = new Set();
    let pendingFrame = 0;
    const limit = value => Math.max(0, Math.min(1, value));
    function paint() {
      pendingFrame = 0;
      const height = window.innerHeight;
      const frames = Array.from(visible, element => [element, element.getBoundingClientRect()]);
      for (const [element, rect] of frames) {
        // The artwork is at rest by the time the reader reaches its controls.
        const arrival = limit((height - rect.top) / (height * .5 + rect.height * .26));
        const toGo = (1 - arrival) ** 2;
        if (element === closing) {
          closing.style.setProperty("--ink-left", (1 - limit((height - rect.top) / (height * .38))).toFixed(4));
        } else if (element === desk) {
          paper.style.transform = "translateY(" + (toGo * 34).toFixed(2) + "px) rotate(" + (-toGo * 4).toFixed(3) + "deg)";
          const travel = limit((height - rect.top) / (height + rect.height));
          landscape.style.transform = "scale(1.1) translateX(" + ((.5 - travel) * 7).toFixed(2) + "%)";
        }
      }
    }
    function schedule() {
      if (visible.size && !pendingFrame) pendingFrame = requestAnimationFrame(paint);
    }
    let observer;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target);
          else visible.delete(entry.target);
        }
        schedule();
      }, {rootMargin:"60px"});
      for (const element of [desk, closing]) observer.observe(element);
    }
    window.addEventListener("scroll", schedule, {passive:true});
    window.addEventListener("resize", schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(pendingFrame);
      landscape.style.removeProperty("transform");
      paper.style.removeProperty("transform");
      closing.style.removeProperty("--ink-left");
    };
  });
}
