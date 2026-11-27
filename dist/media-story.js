(() => {
  const hosts = [...document.querySelectorAll("[data-film]")];
  const appPreviews = hosts.filter(host => host.matches(".screen-frame"));
  const appRail = document.querySelector(".app-scenes");
  const viewer = document.getElementById("screen-viewer");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const conserve = () => reduce.matches || navigator.connection?.saveData;
  const portrait = matchMedia("(max-width:680px), (max-width:1000px) and (max-aspect-ratio:1/1)");
  const films = new Map();
  const wear = document.getElementById("film-wear");
  const placements = [...document.querySelectorAll("[data-placement]")];
  const posters = ["story-wear-real", "story-wear-sun-sweep-uv"];
  const descriptions = ["Three Cadence placements side by side: back collar outdoors, front collar at work, and posture brace at home.", "Close-up of the Cadence UV window with an illustrative reading from shade into sunlight."];
  function showPlacement(index) {
    placements.forEach((button,i) => button.setAttribute("aria-pressed", String(i === index)));
    const poster = wear.querySelector("img");
    poster.src = "media/" + posters[index] + ".webp";
    poster.alt = descriptions[index];
  }
  for (const [index, button] of placements.entries()) {
    button.addEventListener("click", () => {
      showPlacement(index);
      if (conserve()) return;
      const state = films.get(wear);
      const time = index === 0 ? .05 : 6.68;
      if (state.video?.readyState >= 1) state.video.currentTime = time;
      else state.resumeTime = time;
      preferred = state;
      schedule();
    });
  }
  let preferred, scheduled, enlargedState, pending, settleTimer;
  let heldFilms = new Set();
  document.addEventListener("story-film-scrub", event => {
    heldFilms = new Set(event.detail.hosts.map(host => films.get(host)).filter(Boolean));
    for (const state of heldFilms) state.scrubProgress = event.detail.progress;
    schedule();
  });
  function seekHeldFilm(state) {
    if (state.scrubProgress === undefined || state.playing) return;
    if (state.blocked || state.unavailable || state.paused) return;
    const video = state.video;
    if (!video || !Number.isFinite(video.duration) || video.seeking) return;
    const target = state.scrubProgress * Math.max(0, video.duration - .10);
    if (Math.abs(video.currentTime - target) > .07) {
      video.currentTime = target;
    }
  }
  const source = (host, story = false) => "media/" + (story && host.dataset.filmStory ||
    ((host.dataset.filmPortrait && portrait.matches) ? host.dataset.filmPortrait : host.dataset.film)) + ".mp4" +
    (host.dataset.filmVersion ? "?v=" + encodeURIComponent(host.dataset.filmVersion) : "");

  function stop(state) {
    if (state.playing) {
      state.playing = false;
      state.video?.pause();

    }
  }
  function retire(state) {
    stop(state);
    if (state.video) {
      const old = state.video;
      state.video = null;
      old.remove();
      old.removeAttribute("src");
      old.load();
      state.scrubLoad?.abort();
      if (state.scrubUrl) URL.revokeObjectURL(state.scrubUrl);
      state.scrubLoad = state.scrubUrl = null;
    }
    state.done = false;
    state.scrubProgress = undefined;
    state.storySource = false;
    state.resumeTime = 0;
    state.blocked = false;
    state.unavailable = !state.host.dataset.film;

  }
  function start(state, scrubbing = false) {
    if (state.playing || state.done || state.blocked || state.unavailable) return;
    if (!state.video) {
      const v = document.createElement("video");
      v.className = "film-layer";
      v.muted = v.defaultMuted = v.playsInline = true;
      v.loop = appPreviews.includes(state.host);
      v.setAttribute("aria-hidden","true");
      v.disablePictureInPicture = true;
      v.preload = scrubbing ? "auto" : "none";
      state.video = v;
      state.storySource = scrubbing && Boolean(state.host.dataset.filmStory);
      if (state.host === wear) v.addEventListener("timeupdate", () => {
        if (conserve() || v !== state.video || v.paused) return;
        const index = v.currentTime >= 6 && v.currentTime < 13 ? 1 : 0;
        if (placements[index].getAttribute("aria-pressed") !== "true") showPlacement(index);
      });
      v.addEventListener("loadedmetadata",() => {
        if (v === state.video && state.resumeTime > 0) {
          v.currentTime = Math.min(state.resumeTime,v.duration);
          state.resumeTime = 0;
        }
      },{once:true});
      v.addEventListener("loadeddata", () => {
        if (v !== state.video || state.scrubProgress === undefined) return;
        v.classList.add("has-frame");
        seekHeldFilm(state);
      });
      v.addEventListener("seeked", () => {
        if (v !== state.video || state.scrubProgress === undefined) return;
        v.classList.add("has-frame");
        seekHeldFilm(state);
      });
      v.addEventListener("playing",() => {
        if (v === state.video && !v.paused) v.classList.add("has-frame");
      });
      v.addEventListener("ended",() => {
        if (v !== state.video) return;
        state.playing = false;
        if (!heldFilms.has(state) && !conserve() && !document.hidden && !viewer?.open) {
          const selector = state.host.matches(".case-stage") ? "[data-case]" : null;
          if (selector) {
            const options = [...document.querySelectorAll(selector)];
            const index = options.findIndex(el=>el.matches('[aria-current="true"],[aria-pressed="true"]'));
            options[(index+1)%options.length]?.click();
          }
        }
        state.done = true;

        if (preferred === state) preferred = null;
        schedule();
      });
      v.addEventListener("error",() => {
        if (v !== state.video) return;
        v.classList.remove("has-frame");
        state.playing = false;
        state.unavailable = true;
        if (preferred === state) preferred = null;
        schedule();
      });
      state.slot.append(v);
      if (scrubbing) {
        // Use a local, seekable source even when the preview host serves no byte ranges.
        const load = new AbortController();
        state.scrubLoad = load;
        fetch(source(state.host, scrubbing), {signal: load.signal})
          .then(response => {
            if (!response.ok) throw new Error("Video unavailable");
            return response.blob();
          })
          .then(blob => {
            if (v !== state.video) return;
            state.scrubUrl = URL.createObjectURL(blob);
            v.src = state.scrubUrl;
          })
          .catch(() => {
            if (v !== state.video) return;
            state.unavailable = true;
          });
      } else {
        v.src = source(state.host);
      }
    }
    if (scrubbing) {
      const v = state.video;
      if (v.readyState >= 2) v.classList.add("has-frame");
      seekHeldFilm(state);
      return;
    }
    state.playing = true;

    const v = state.video;
    v.play().catch(error => {
      if (state.video !== v || v.error || error.name === "AbortError") return;
      state.playing = false;
      state.blocked = true;
      schedule();
    });
  }
  function update() {
    scheduled = 0;
    const mast = document.querySelector(".mast").offsetHeight;
    const canAutoplay = !conserve() && !document.hidden && !viewer?.open;
    const rail = appRail?.getBoundingClientRect();
    for (const host of appPreviews) {
      const state = films.get(host);
      const box = host.getBoundingClientRect();
      const visible = Math.min(box.bottom, innerHeight) - Math.max(box.top, mast);
      const visibleWidth = Math.min(box.right, rail?.right ?? innerWidth, innerWidth) - Math.max(box.left, rail?.left ?? 0, 0);
      if (canAutoplay && visibleWidth >= box.width * .60 && visible >= Math.min(box.height, innerHeight - mast) * .60) {
        start(state);
      } else {
        stop(state);
      }
    }
    if (heldFilms.size && !conserve() && !document.hidden && !viewer?.open) {
      clearTimeout(settleTimer);
      pending = settleTimer = undefined;
      for (const state of films.values()) {
        if (appPreviews.includes(state.host)) continue;
        if (heldFilms.has(state)) {
          stop(state);
          if (!state.paused) start(state, true);
          seekHeldFilm(state);
        } else stop(state);
      }
      return;
    }
    const candidates = [];
    const center = (innerHeight + mast) / 2;
    let playingInView;
    for (const state of films.values()) {
      if (appPreviews.includes(state.host)) continue;
      if (state.host.closest("details:not([open])")) {
        if (preferred === state) preferred = null;
        continue;
      }
      const b = state.host.getBoundingClientRect();
      const visible = Math.max(0,Math.min(b.bottom,innerHeight) - Math.max(b.top,0));
      if (state.host.hasAttribute("data-wheel-scrub")) {
        if (preferred === state && (visible < 24 || state.unavailable)) preferred = null;
        continue;
      }
      const fraction = visible / Math.max(1, Math.min(b.height,innerHeight));
      const centered = Math.abs((b.top+b.bottom)/2 - center) <= (innerHeight - mast) * .21;
      if (fraction >= .20 && state.playing && !state.paused && !state.done) playingInView = state;
      if (fraction >= .68 && centered && !state.unavailable && !state.blocked && !state.paused && !(state.done && state.host.matches(".hero"))) {
        candidates.push({state,rank:fraction - .22*Math.abs((b.top+b.bottom)/2-innerHeight/2)/innerHeight});
      } else if (preferred === state && (visible < 24 || state.unavailable)) preferred = null;
    }
    let chosen;
    if (!document.hidden && !viewer?.open) {
      if (preferred) chosen = preferred;
      else if (!conserve()) {
        candidates.sort((a,b)=>b.rank-a.rank);
        const first = candidates[0];
        if (first) {
          chosen = first.state;
        }
        if (playingInView) chosen = playingInView;
      }
    }
    if (chosen && !preferred && !chosen.playing) {
      if (pending !== chosen) {
        clearTimeout(settleTimer);
        pending = chosen;
        settleTimer = setTimeout(() => {
          settleTimer = undefined;
          schedule();
        }, 220);
      }
      if (settleTimer !== undefined) chosen = undefined;
    } else {
      clearTimeout(settleTimer);
      settleTimer = undefined;
      pending = undefined;
    }
    for (const state of films.values()) {
      if (!appPreviews.includes(state.host) && (state !== chosen || state.paused)) stop(state);
    }
    if (chosen && !chosen.paused) {
      if (chosen.done && !chosen.host.matches(".case-stage")) chosen.done=false;
      start(chosen);
      if (chosen.video) {
        const rect = chosen.host.getBoundingClientRect();
        const exit = Math.max(0, Math.min(1, 1 - rect.bottom / Math.max(1, rect.height)));
        chosen.video.playbackRate = chosen.host === wear || chosen.host.matches(".hero") ? 1 : 1 + exit * .35;
      }
    }
  }
  function schedule() { if (!scheduled) scheduled = requestAnimationFrame(update); }
  for (const host of hosts) {
    const state = {host,slot:host.querySelector("[data-film-slot]") || host,video:null,
      unavailable:!host.dataset.film,paused:false,done:false,playing:false};
    films.set(host,state);
    host.addEventListener("changefilm",e => {
      if (host.dataset.film === e.detail && !state.storySource) return;
      host.dataset.film = e.detail;
      retire(state);
      if (e.detail && !conserve()) preferred = state;
      schedule();
    });
  }
  window.addEventListener("scroll",schedule,{passive:true});
  appRail?.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule);
  document.addEventListener("toggle", event => {
    const detail = event.target;
    if (detail instanceof HTMLDetailsElement && detail.open) {
      const state = films.get(detail.querySelector("[data-film]"));
      if (state && !conserve()) preferred = state;
    }
    schedule();
  }, true);
  document.addEventListener("visibilitychange",() => {
    if (document.hidden) viewer?.querySelector("video")?.pause();
    update();
  });
  reduce.addEventListener("change",() => {
    preferred = null;
    if (reduce.matches) {

      viewer?.querySelector("video")?.pause();
    }
    update();
  });
  portrait.addEventListener("change",() => {
    for (const state of films.values()) if (state.host.dataset.filmPortrait) retire(state);
    schedule();
  });
  if (viewer && typeof viewer.showModal === "function") {
    for (const link of document.querySelectorAll(".screen-link")) {
      link.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        const state = films.get(link.closest("[data-film]"));
        enlargedState = state;
        const v = document.createElement("video");
        v.controls = conserve(); v.loop = true; v.playsInline = v.muted = true;
        v.preload = "metadata";
        v.poster = link.querySelector("img").currentSrc || link.href;
        v.src = source(state.host);
        v.setAttribute("aria-label",state.host.dataset.filmLabel + " app recording");
        const time = state.done ? 0 : state.video?.currentTime || 0;
        v.addEventListener("loadedmetadata",() => {if(time && Number.isFinite(v.duration)) v.currentTime = Math.min(time,v.duration);},{once:true});
        v.addEventListener("error",() => {
          if (!viewer.open) return;
          const fallback = new Image();
          fallback.alt = link.querySelector("img").alt;
          fallback.src = link.href;
          v.replaceWith(fallback);
        },{once:true});
        viewer.append(v);
        viewer.showModal();
        update();
        if (!conserve() && !state.paused) v.play().catch(()=>{});
      });
    }
    viewer.querySelector("button").addEventListener("click",()=>viewer.close());
    viewer.addEventListener("close",() => {
      const v = viewer.querySelector("video");
      if (v) {
        if (enlargedState && v.readyState >= 2) {
          const state = enlargedState;
          state.done = v.ended;
          state.paused = v.paused && !v.ended;
          if (state.video && state.video.readyState >= 1) {
            state.video.currentTime = v.currentTime;
          } else {
            state.resumeTime = v.currentTime;
          }

        }
        v.pause();v.remove();v.removeAttribute("src");v.load();
      }
      enlargedState = null;
      viewer.querySelector("img")?.remove();
      schedule();
    });
    viewer.addEventListener("click",event => {
      const b = viewer.getBoundingClientRect();
      if (event.target===viewer && (event.clientX<b.left || event.clientX>b.right || event.clientY<b.top || event.clientY>b.bottom)) viewer.close();
    });
  }
  update();
})();

