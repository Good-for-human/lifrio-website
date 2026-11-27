(() => {
  const cue = document.querySelector(".cue");
  if (window.IntersectionObserver && cue) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      if (matchMedia("(prefers-reduced-motion: no-preference)").matches) {
        cue.querySelector(".cue-trace").animate([
          {strokeDasharray:"1 1", strokeDashoffset:"1"},
          {strokeDasharray:"1 1", strokeDashoffset:"0"}
        ], {duration:1800, easing:"linear"});
      }
    }, {threshold:.55});
    observer.observe(cue);
  }
})();
