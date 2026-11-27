function postureScrollRange(practice, stage, track) {
  const travel = track.offsetHeight - practice.offsetHeight;
  if (travel > 1) {
    return {origin: track.getBoundingClientRect().top - parseFloat(getComputedStyle(practice).top), distance: travel};
  }
  const box = stage.getBoundingClientRect();
  return {origin: box.top + box.height / 2 - innerHeight / 2, distance: innerHeight * .29};
}

(() => {

  document.querySelectorAll("[data-posture]").forEach(setup);

  if ("IntersectionObserver" in window) {
    const observeTrace = (threshold, rootMargin) => new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.toggleAttribute("data-traced", entry.intersectionRatio >= threshold);
      }
    }, {rootMargin, threshold});
    const postureTrace = observeTrace(.55, "-64px 0px -64px 0px");
    const daylightTrace = observeTrace(.99, "-64px 0px -12% 0px");
    document.querySelectorAll(".posture-library").forEach(library => {
      library.setAttribute("data-trace-ready", "");
      library.querySelectorAll("[data-posture-diagram], .daylight-art").forEach(plate => {
        const trace = plate.querySelector("[data-posture-diagram] .posture-trace");
        if (trace) {
          const pulse = trace.cloneNode(false);
          pulse.classList.replace("posture-trace", "posture-trace-pulse");
          trace.after(pulse);
        }
        (trace ? postureTrace : daylightTrace).observe(plate);
      });
    });
  }

  function setup(practice) {
    const stage = practice.querySelector(".lf-practice-stage");
    const track = practice.closest(".pose-demo");
    const slider = practice.querySelector("input[type=range]");
    const figure = practice.querySelector(".lf-practice-figure");
    const pointer = practice.querySelector(".lf-practice-pointer");
    const ticks = practice.querySelector(".lf-practice-ticks");
    const calibrate = practice.querySelector("[data-practice-calibrate]");
    const status = practice.querySelector("[data-practice-state]");
    const announce = practice.querySelector("[data-practice-announce]");
    const axes = {
      forward: { position: 0, baseline: 0, start: "Lean back", end: "Lean forward", lower: "Back", upper: "Forward" },
      side: { position: 0, baseline: 0, start: "Lean left", end: "Lean right", lower: "Left", upper: "Right" }
    };
    const choices = practice.querySelectorAll("[data-axis-choice]");
    const progress = practice.querySelector("progress");
    const reminder = practice.querySelector("[data-reminder-label]");
    const seconds = practice.querySelector("[data-reminder-seconds]");
    const clock = practice.querySelector(".reminder-clock");
    const duration = 3000;
    let activeAxis = "forward";
    let inView = false;
    let startedAt = null;
    let tickTimer;
    let manual = false;
    let scrollFrame;
    let scrollElapsed = 0;
    let posePosition = 0;
    let settledScrollFraction = null;
    let previousPoseFrame = 0;
    const allowMotion = matchMedia("(prefers-reduced-motion: no-preference)");

    function takeControl() {
      if (manual) return;
      manual = true;
      stage.dataset.drive = "manual";
    }

    function selectAxis(axis) {
      if (axis === activeAxis) return;
      activeAxis = axis;
      choices.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.axisChoice === axis)));
      resetEpisode();
    }

    for (const choice of choices) {
      choice.addEventListener("click", () => {
        takeControl();
        selectAxis(choice.dataset.axisChoice);
        render();
      });
    }

    for (let degree = -60; degree <= 60; degree += 5) {
      const major = degree % 15 === 0;
      const tick = document.createElementNS("http://www.w3.org/2000/svg", "path");
      tick.setAttribute("d", major ? "M150 57v12" : "M150 60v5");
      tick.setAttribute("transform", "rotate(" + degree + " 150 197.5)");
      if (major) tick.classList.add("major");
      ticks.append(tick);
    }

    function resetEpisode() {
      clearTimeout(tickTimer);
      tickTimer = undefined;
      startedAt = null;
      announce.textContent = "";
    }

    function render() {
      const axis = axes[activeAxis];
      const delta = axis.position - (manual ? axis.baseline : 0);
      const magnitude = Math.abs(delta);
      const direction = delta < 0 ? axis.lower : axis.upper;
      const frame = axis.position + 30;
      const outside = magnitude > 15;
      const tracking = outside && (manual ? inView && !document.hidden : allowMotion.matches);
      if (manual && !tracking && startedAt !== null) resetEpisode();
      if (manual && tracking && startedAt === null) {
        startedAt = performance.now();
        announce.textContent = "Outside range. Reminder countdown started.";
      }
      const elapsed = tracking ? (manual ? performance.now() - startedAt : scrollElapsed) : 0;
      const nudged = elapsed >= duration;
      if (manual && tracking && !nudged && tickTimer === undefined) {
        tickTimer = setTimeout(() => {
          tickTimer = undefined;
          render();
        }, 50);
      }
      progress.value = Math.min(elapsed, duration) / 1000;
      clock.style.setProperty("--clock-remaining", String(100 * (1 - progress.value / progress.max)));
      seconds.textContent = nudged ? "✓" : Math.ceil((duration - Math.min(elapsed, duration)) / 1000) + "s";
      const nudgeLabel = manual ? "Gentle nudge" : activeAxis === "forward" ? "Forward tilt nudge" : "Side tilt nudge";
      const label = nudged ? nudgeLabel : tracking ? "Waiting" : "Ready";
      if (manual && nudged && reminder.textContent !== label) announce.textContent = "Gentle nudge.";
      reminder.textContent = label;
      stage.dataset.axis = activeAxis;
      stage.dataset.state = outside ? nudged ? "nudged" : "out" : "in";
      stage.toggleAttribute("data-nudge-motion", nudged && inView && !document.hidden);
      window.setPostureFigure(figure, activeAxis, axis.position);
      pointer.setAttribute("transform", "rotate(" + delta + " 150 197.5)");
      practice.querySelector("[data-practice-angle]").textContent = magnitude;
      practice.querySelector("[data-practice-direction]").textContent = delta === 0 ? "At your baseline" : direction + " of baseline";
      practice.querySelector("[data-practice-start]").textContent = axis.start;
      practice.querySelector("[data-practice-end]").textContent = axis.end;
      status.textContent = nudged ? nudgeLabel : outside ? "Outside range" : "In range";
      slider.value = axis.position;
      slider.style.setProperty("--slider-fill", frame / 60 * 100 + "%");
      slider.setAttribute("aria-valuetext", delta === 0 ? "At your baseline, in range" :
        magnitude + " degrees " + direction.toLowerCase() + " of baseline, " + status.textContent.toLowerCase());
    }

    slider.addEventListener("input", () => {
      takeControl();
      axes[activeAxis].position = Number(slider.value);
      render();
    });
    calibrate.addEventListener("click", () => {
      takeControl();
      const axis = axes[activeAxis];
      axis.baseline = axis.position;
      resetEpisode();
      render();
      announce.textContent = "Baseline set.";
    });
    const clamp = value => Math.min(1, Math.max(0, value));
    const ease = value => {
      const step = clamp(value);
      return step * step * (3 - 2 * step);
    };
    function paintPose(fraction, now) {
      const axis = fraction < .5 ? "forward" : "side";
      const phase = fraction * 2 - (axis === "side" ? 1 : 0);
      const target = axis === "forward" ? 22 : 20;
      const returnToBaseline = axis === "forward" && !track.hasAttribute("data-wheel-scrub")
        ? 1 - ease((phase - .82) / .18) : 1;
      const desired = target * ease(phase / .34) * returnToBaseline;
      if (axis !== activeAxis) posePosition = 0;
      const step = now === undefined ? Infinity : Math.min(34, Math.max(8, now - previousPoseFrame)) * .036;
      previousPoseFrame = now ?? 0;
      posePosition += Math.sign(desired - posePosition) * Math.min(step, Math.abs(desired - posePosition));
      axes[axis].position = Math.round(posePosition);
      scrollElapsed = duration * clamp((phase - .24) / .36);
      selectAxis(axis);
      render();
      return Math.abs(desired - posePosition) > .01;
    }
    function queueScroll() {
      if (!track || track.hasAttribute("data-wheel-scrub") || manual || !allowMotion.matches || scrollFrame) return;
      scrollFrame = requestAnimationFrame(now => {
        scrollFrame = undefined;
        if (track.hasAttribute("data-wheel-scrub") || manual || !allowMotion.matches) return;
        const {origin, distance} = postureScrollRange(practice, stage, track);
        const fraction = clamp(-origin / distance);
        if (fraction === settledScrollFraction) return;
        if (paintPose(fraction, now)) {
          settledScrollFraction = null;
          queueScroll();
        } else {
          settledScrollFraction = fraction;
        }
      });
    }
    document.addEventListener("story-scrub-progress", event => {
      if (event.detail.id !== "posture") return;
      settledScrollFraction = null;
      if (manual) {
        manual = false;
        stage.dataset.drive = "scroll";
        resetEpisode();
      }
      paintPose(event.detail.progress);
    });
    function centerPostureStage() {
      const mast = document.querySelector(".mast").offsetHeight;
      const stageOffset = stage.getBoundingClientRect().top - practice.getBoundingClientRect().top;
      const centered = (innerHeight + mast - stage.offsetHeight) / 2 - stageOffset;
      const lastVisible = innerHeight - practice.offsetHeight - 12;
      practice.style.setProperty("--pose-pin", Math.max(mast + 12, Math.min(centered, lastVisible)) + "px");
      queueScroll();
    }
    function syncMotion() {
      settledScrollFraction = null;
      track?.toggleAttribute("data-scroll-demo", allowMotion.matches);
      if (allowMotion.matches) {
        if (!manual) stage.dataset.drive = "scroll";
        centerPostureStage();
      } else if (!manual) {
        posePosition = 0;
        axes.forward.position = axes.side.position = 0;
        selectAxis("forward");
        render();
      }
    }
    window.addEventListener("scroll", queueScroll, { passive: true });
    window.addEventListener("resize", centerPostureStage);
    if ("ResizeObserver" in window) new ResizeObserver(centerPostureStage).observe(practice);
    allowMotion.addEventListener("change", syncMotion);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        render();
        if (scrollY > 0) queueScroll();
      }, { threshold: .15 }).observe(practice);

    } else {
      inView = true;
    }
    document.addEventListener("visibilitychange", render);
    syncMotion();
    render();
  }
})();
