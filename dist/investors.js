(() => {
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const photo = document.querySelector(".product-photo img");
  const frame = document.querySelector(".product-frame");
  const trace = document.querySelector(".signal");
  const path = document.querySelector("#signal-path");
  const ink = document.querySelector(".signal-ink");
  const cursor = document.querySelector(".signal-cursor");
  const length = path.getTotalLength();
  let pendingFrame = 0;

  function draw() {
    pendingFrame = 0;
    const height = window.innerHeight;
    const photoBounds = frame.getBoundingClientRect();
    const traceBounds = trace.getBoundingClientRect();
    const travel = Math.max(0, Math.min(1, (height * .86 - traceBounds.top) / (height * .56)));
    const camera = Math.max(0, Math.min(1, -photoBounds.top / photoBounds.height));
    photo.style.transform = "scale(" + (1 + camera * .065) + ")";
    ink.style.strokeDashoffset = String(1 - travel);
    const point = path.getPointAtLength(length * travel);
    cursor.setAttribute("cx", point.x);
    cursor.setAttribute("cy", point.y);
  }

  function queueDraw() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(draw);
  }

  function syncPreference() {
    window.removeEventListener("scroll", queueDraw);
    window.removeEventListener("resize", queueDraw);
    cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
    if (preference.matches) {
      photo.style.removeProperty("transform");
      ink.style.removeProperty("stroke-dashoffset");
      return;
    }
    window.addEventListener("scroll", queueDraw, { passive: true });
    window.addEventListener("resize", queueDraw);
    queueDraw();
  }

  preference.addEventListener("change", syncPreference);
  syncPreference();
})();
