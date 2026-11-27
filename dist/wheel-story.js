(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const wheelPointer = matchMedia("(hover: hover) and (pointer: fine)");
  const viewer = document.getElementById("screen-viewer");
  const masthead = document.querySelector(".mast");
  const root = document.documentElement;
  const posture = document.querySelector("[data-posture]");
  const postureTrack = posture.closest(".pose-demo");
  const stage = posture.querySelector(".lf-practice-stage");
  const postureDistance = 1520;
  let position = 0, skipped = false;
  let scene, frame = 0, glideDirection = 0, lastInput = -Infinity;

  const enabled = () => wheelPointer.matches && !reduce.matches && !navigator.connection?.saveData;
  const unavailable = () => !enabled() || document.hidden || viewer?.open;
  const scroll = top => window.scrollTo({top, behavior: "instant"});

  function syncMode() {
    postureTrack.toggleAttribute("data-wheel-scrub", enabled());
    if (!enabled()) leave();
  }
  function nextScene(from, to, direction) {
    if (skipped || position === (direction > 0 ? 1 : 0)) return;
    const center = (innerHeight + masthead.offsetHeight) / 2;
    const box = stage.getBoundingClientRect();
    const y = Math.max(0, Math.round(from + box.top + box.height / 2 - center));
    const tolerance = Math.max(16, Math.min(90, innerHeight * .10));
    if ((y - from) * direction >= -tolerance && (to - y) * direction >= 0) {
      return direction > 0 ? Math.max(y, from) : Math.min(y, from);
    }
  }

  function paint() {
    const {progress} = scene;
    position = progress;
    masthead.style.setProperty("--story-progress", String(progress));
    document.dispatchEvent(new CustomEvent("story-scrub-progress", {detail: {id:"posture", progress}}));
  }
  const easeOut = progress => 1 - (1 - progress) ** 2;
  function enter(y, direction) {
    const start = scrollY;
    // Cancel the previous native wheel glide at its current position before easing to the cue.
    scroll(start);
    const progress = position;
    root.setAttribute("data-story-steering", "");
    scene = {y, direction, progress, target: progress, lastFrame: 0, carry: 0,
      approach: {start, lastApplied: start, began: performance.now(),
        duration: Math.min(140, Math.max(36, Math.abs(y - start) * .85))}};
    frame = requestAnimationFrame(tick);
  }
  function pin() {
    masthead.setAttribute("data-story-hold", "");
    paint();
  }
  function leave() {
    scene = undefined;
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
    const step = Math.min(elapsed * .00027, distance * (1 - Math.exp(-elapsed / 44)));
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
        const target = scene.target + direction * Math.min(Math.abs(delta), 174) / postureDistance;
        const edge = direction > 0 ? 1 : 0;
        scene.carry = Math.min(72, Math.max(0, (target - edge) * direction * postureDistance));
        scene.target = Math.min(1, scene.progress + .075, Math.max(0, scene.progress - .075, target));
        if (!frame) frame = requestAnimationFrame(tick);
        return;
      }
    }
    if (glideDirection) leave();
    const cue = nextScene(scrollY, scrollY + delta, direction);
    if (cue === undefined) return;
    event.preventDefault();
    enter(cue, direction);
  }, {passive: false});

  window.addEventListener("keydown", event => {
    if (["Escape", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) {
      if (event.key === "Escape" && scene) skipped = true;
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
