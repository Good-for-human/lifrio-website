/* The same original artwork drives the film and the hands-on instrument. */
(() => {
  const ns = "http://www.w3.org/2000/svg";
  const sources = new Map();
  const instances = new WeakMap();
  const pair = /(-?[\d.]+) (-?[\d.]+)/g;
  const collar = {
    forward: {center: [194, 173], down: [181, 201]},
    side: {center: [302, 172], down: [302, 204]}
  };
  function smooth(value) {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  }

  function pathsFor(axis) {
    if (!sources.has(axis)) {
      const request = fetch("media/seated-" + axis + ".svg").then(async response => {
        if (!response.ok) throw new Error("Posture illustration unavailable");
        const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
        return Array.from(svg.querySelectorAll("path"), path => {
          const outline = path.getAttribute("d");
          const moving = Array.from(outline.matchAll(pair)).some(point => Number(point[2]) < 386);
          return {fill:path.getAttribute("fill"), outline, moving};
        });
      });
      sources.set(axis, request);
      request.catch(() => sources.delete(axis));
    }
    return sources.get(axis);
  }

  function pose(axis, degrees) {
    const radians = degrees * Math.PI / 180;
    const tuck = Math.pow(Math.max(0, degrees) / 44, 1.15);
    return (original, sx, sy) => {
      const x = Number(sx), y = Number(sy);
      // Everything below the hips, including the stool and shoes, stays registered.
      if (y >= 386 || degrees === 0) return original;
      if (axis === "side") {
        const roll = radians * .64 * smooth((386 - y) / 150);
        return (300 + (x - 300) * Math.cos(roll) - (y - 365) * Math.sin(roll)).toFixed(2)
          + " " + (365 + (x - 300) * Math.sin(roll) + (y - 365) * Math.cos(roll)).toFixed(2);
      }
      const upper = smooth((373 - y) / 239);
      const head = smooth((220 - y) / 104);
      const turn = tuck * head * .72;
      const dx = Math.sin(radians) * 188 * upper + (x - 239) * (Math.cos(turn) - 1) - (y - 136) * Math.sin(turn);
      const dy = tuck * (38 * upper + 33 * head) + (x - 239) * Math.sin(turn) + (y - 136) * (Math.cos(turn) - 1);
      return (x + dx).toFixed(2) + " " + (y + dy).toFixed(2);
    };
  }

  window.setPostureFigure = async (host, axis, degrees) => {
    let state = instances.get(host);
    if (!state) {
      state = {};
      instances.set(host, state);
    }
    const angle = Math.round(degrees * 2) / 2;
    if (state.axis === axis && state.angle === angle) return;
    state.axis = axis;
    state.angle = angle;
    try {
      const shapes = await pathsFor(axis);
      if (state.axis !== axis || state.angle !== angle) return;
      if (state.drawnAxis !== axis) {
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", "0 0 600 600");
        svg.setAttribute("aria-hidden", "true");
        state.paths = shapes.map(shape => {
          const path = document.createElementNS(ns, "path");
          path.setAttribute("fill", shape.fill);
          path.setAttribute("d", shape.outline);
          svg.append(path);
          return path;
        });
        state.sensor = document.createElementNS(ns, "g");
        state.sensor.classList.add("pose-sensor");
        const mark = document.createElementNS(ns, "g");
        if (axis === "forward") mark.setAttribute("transform", "scale(.72 1)");
        mark.innerHTML = '<rect x="-8" y="-16" width="16" height="32" rx="8" fill="#30332f" stroke="#20251f" stroke-width="1.5"/>'
          + '<circle cx="0" cy="-9" r="1" fill="#f2a16d"/>'
          + '<circle cx="0" cy="-4.5" r="1.65" fill="#151a16"/>'
          + '<circle cx="0" cy="7" r="3.1" fill="none" stroke="#656960" stroke-width="1"/>';
        const nudge = document.createElementNS(ns, "g");
        nudge.classList.add("pose-nudge");
        nudge.setAttribute("transform", "translate(-7 0)");
        for (const outline of ["M-7 -18Q-24 0 -7 18", "M-23 -29Q-50 0 -23 29"]) {
          const wave = document.createElementNS(ns, "path");
          wave.setAttribute("d", outline);
          nudge.append(wave);
        }
        state.sensor.append(mark, nudge);
        if (axis === "side") {
          const mirrored = nudge.cloneNode(true);
          mirrored.setAttribute("transform", "translate(7 0) scale(-1 1)");
          state.sensor.append(mirrored);
        }
        svg.append(state.sensor);
        host.replaceChildren(svg);
        host.classList.add("pose-ready");
        state.drawnAxis = axis;
      }
      const deform = pose(axis, angle);
      const {center, down} = collar[axis];
      const [x, y] = deform(center.join(" "), ...center).split(" ").map(Number);
      const [dx, dy] = deform(down.join(" "), ...down).split(" ").map(Number);
      const roll = Math.atan2(x - dx, dy - y) * 180 / Math.PI;
      state.sensor.setAttribute("transform", `translate(${x} ${y}) rotate(${roll})`);
      shapes.forEach((shape, i) => {
        if (shape.moving) state.paths[i].setAttribute("d", angle ? shape.outline.replace(pair, deform) : shape.outline);
      });
    } catch {
      if (state.axis !== axis || state.angle !== angle) return;
      host.replaceChildren();
      host.classList.remove("pose-ready");
      state.drawnAxis = state.axis = undefined;
    }
  };
})();


