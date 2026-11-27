(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const wheelPointer = matchMedia("(hover: hover) and (pointer: fine)");
  const viewer = document.getElementById("screen-viewer");
  const masthead = document.querySelector(".mast");
  const root = document.documentElement;
  const collection = document.querySelector("#case-preview");
  const posture = document.querySelector("[data-posture]");
  const postureTrack = posture.closest(".pose-demo");
  const stage = posture.querySelector(".lf-practice-stage");
  const chart = document.querySelector(".daylight-chart");
  const hardware = document.querySelector(".product-window");
  const positions = new Map();
  const skipped = new Set();
  let scene, frame = 0, glideDirection = 0, lastInput = -Infinity;

  const enabled = () => wheelPointer.matches && !reduce.matches && !navigator.connection?.saveData;
  const unavailable = () => !enabled() || document.hidden || viewer?.open;
  const scroll = top => window.scrollTo({top, behavior: "instant"});

  function syncMode() {
    [postureTrack, chart, hardware, collection].forEach(element => element.toggleAttribute("data-wheel-scrub", enabled()));
    if (!enabled()) leave();
  }
  function nextScene(from, to, direction) {
    const center = (innerHeight + masthead.offsetHeight) / 2;
    const anchor = element => {
      const box = element.getBoundingClientRect();
      return Math.max(0, Math.round(from + box.top + box.height / 2 - center));
    };
    const candidates = [];
    candidates.push({id: "posture", y: anchor(stage), distance: 1520, rate: .00027});
    if (chart.hasAttribute("data-uv-manual")) positions.set("uv", Number(chart.dataset.uvProgress));
    candidates.push({id: "uv", y: anchor(chart), distance: 820, rate: .00048});
    if (!hardware.hasAttribute("data-story-manual")) candidates.push({id: "hardware", y: anchor(hardware), distance: 580, rate: .00068});
    if (!collection.hasAttribute("data-story-manual")) {
      candidates.push({id: "cases", y: anchor(collection), distance: 2380, rate: .00028, films: [collection]});
    }
    const edge = direction > 0 ? 1 : 0;
    const tolerance = Math.max(16, Math.min(90, innerHeight * .10));
    const cue = candidates.filter(cue => !skipped.has(cue.id) && (positions.get(cue.id) ?? 0) !== edge &&
      (cue.y - from) * direction >= -tolerance && (to - cue.y) * direction >= 0)
      .sort((a, b) => (a.y - b.y) * direction)[0];
    if (cue) cue.y = direction > 0 ? Math.max(cue.y, from) : Math.min(cue.y, from);
    return cue;
  }
  const notifyFilms = (hosts, progress) =>
    document.dispatchEvent(new CustomEvent("story-film-scrub", {detail: {hosts, progress}}));

  function paint() {
    const {id, progress} = scene;
    positions.set(id, progress);
    masthead.style.setProperty("--story-progress", String(progress));
    if (scene.films) {
      notifyFilms(scene.films, progress);
    }
    document.dispatchEvent(new CustomEvent("story-scrub-progress", {detail: {id, progress}}));
  }
  const easeOut = progress => 1 - (1 - progress) ** 2;
  function enter(cue, direction) {
    const start = scrollY;
    // Cancel the previous native wheel glide at its current position before easing to the cue.
    scroll(start);
    const progress = positions.get(cue.id) ?? 0;
    root.setAttribute("data-story-steering", "");
    scene = {...cue, direction, progress, target: progress, lastFrame: 0, carry: 0,
      approach: {start, lastApplied: start, began: performance.now(),
        duration: Math.min(140, Math.max(36, Math.abs(cue.y - start) * .85))}};
    frame = requestAnimationFrame(tick);
  }
  function pin() {
    masthead.setAttribute("data-story-hold", "");
    paint();
  }
  function leave() {
    if (scene) {
      if (scene.films) notifyFilms([], 0);
      if (scene.id === "hardware") {
        hardware.style.removeProperty("--exploded-reveal");
        hardware.removeAttribute("data-story-exploded");
      }
      scene = undefined;
    }
    masthead.removeAttribute("data-story-hold");
    masthead.style.removeProperty("--story-progress");
    root.removeAttribute("data-story-steering");
    cancelAnimationFrame(frame);
    frame = 0;
    glideDirection = 0;
  }
  function release() {
    const {carry, direction} = scene;
    leave();
    if (carry < 8 || performance.now() - lastInput > 170) return;
    const from = scrollY, started = performance.now();
    glideDirection = direction;
    root.setAttribute("data-story-steering", "");
    let lastApplied = from;
    function glide(now) {
      frame = 0;
      if (unavailable() || scrollY !== lastApplied) return leave();
      const progress = Math.min(1, Math.max(0, (now - started) / 110));
      scroll(Math.round(from + direction * carry * easeOut(progress)));
      lastApplied = scrollY;
      if (progress < 1) frame = requestAnimationFrame(glide);
      else leave();
    }
    frame = requestAnimationFrame(glide);
  }
  function tick(now) {
    frame = 0;
    if (!scene || unavailable()) return leave();
    if (scene.approach) {
      const approach = scene.approach;
      if (scrollY !== approach.lastApplied) return leave();
      const progress = Math.min(1, Math.max(0, (now - approach.began) / approach.duration));
      scroll(Math.round(approach.start + (scene.y - approach.start) * easeOut(progress)));
      approach.lastApplied = scrollY;
      if (progress < 1 && scene.y !== approach.lastApplied) {
        frame = requestAnimationFrame(tick);
        return;
      }
      scene.approach = undefined;
      pin();
      if (scene.target === scene.progress) return;
    }
    const elapsed = scene.lastFrame ? Math.min(32, Math.max(0, now - scene.lastFrame)) : 16;
    scene.lastFrame = now;
    const remaining = scene.target - scene.progress;
    const distance = Math.abs(remaining);
    const step = Math.min(elapsed * scene.rate, distance * (1 - Math.exp(-elapsed / 44)));
    scene.progress = distance < .002 ? scene.target : scene.progress + Math.sign(remaining) * step;
    paint();
    if (scene.progress !== scene.target) {
      frame = requestAnimationFrame(tick);
    } else {
      scene.lastFrame = 0;
      const edge = scene.direction > 0 ? 1 : 0;
      if (scene.progress === edge) {
        // Paint the final frame before releasing continuous input back to the page.
        frame = requestAnimationFrame(() => {
          if (scene?.target === edge) release();
          else tick(performance.now());
        });
      }
    }
  }
  window.addEventListener("wheel", event => {
    if (unavailable() || event.ctrlKey || event.metaKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
    if (!event.cancelable) return;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    const direction = Math.sign(delta);
    lastInput = performance.now();
    if (scene) {
      if (scene.approach && direction !== scene.direction) {
        leave();
      } else {
        event.preventDefault();
        if (scene.direction !== direction) {
          scene.target = scene.progress;
          scene.direction = direction;
          scene.carry = 0;
        }
        const target = scene.target + direction * Math.min(Math.abs(delta), 174) / scene.distance;
        const edge = direction > 0 ? 1 : 0;
        scene.carry = Math.min(72, Math.max(0, (target - edge) * direction * scene.distance));
        scene.target = Math.min(1, scene.progress + .075, Math.max(0, scene.progress - .075, target));
        if (!frame) frame = requestAnimationFrame(tick);
        return;
      }
    }
    if (glideDirection) leave();
    const cue = nextScene(scrollY, scrollY + delta, direction);
    if (!cue) return;
    event.preventDefault();
    enter(cue, direction);
  }, {passive: false});

  window.addEventListener("keydown", event => {
    if (["Escape", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
      if (event.key === "Escape" && scene) skipped.add(scene.id);
      leave();
    }
  });
  window.addEventListener("pointerdown", event => {
    if (event.target.closest("a, button, input, summary")) leave();
  });
  window.addEventListener("resize", () => leave());
  window.addEventListener("hashchange", () => leave());
  document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); });
  reduce.addEventListener("change", syncMode);
  wheelPointer.addEventListener("change", syncMode);
  syncMode();
})();
