(() => {
  const stage = document.getElementById("case-preview");
  if (!stage) return;

  const image = document.getElementById("case-image");
  const status = document.getElementById("case-status");
  const choices = Array.from(document.querySelectorAll(".case-choices [data-case]"));
  const descriptions = {
    frosted: image.alt,
    classic: "Classic case in solid ivory.",
    mascot: "Sage Lifrio Mascot case with the elf relief from the reference.",
    leather: "Chestnut case with fine leather grain and perimeter stitching.",
    active: "Cream Active case with a sage stripe and woven texture.",
    bunny: "Blush pink Bunny case with two upright ears."
  };
  let request = 0;
  choices[0].setAttribute("aria-current", "true");
  document.addEventListener("story-scrub-progress", event => {
    if (event.detail.id !== "cases") return;
    const index = Math.min(choices.length - 1, Math.floor(event.detail.progress * choices.length));
    choices.forEach((choice, i) => choice.toggleAttribute("data-story-current", i === index));
    stage.setAttribute("data-story-preview", "");
  });

  async function preview(choice) {
    const currentRequest = ++request;
    status.classList.add("sr");
    status.textContent = "";
    if (choice.hasAttribute("aria-current") && !stage.hasAttribute("data-story-preview")) {
      stage.removeAttribute("aria-busy");
      return;
    }

    stage.setAttribute("aria-busy", "true");
    try {
      const next = new Image();
      next.src = choice.href;
      await next.decode();
      if (currentRequest !== request) return;

      image.alt = descriptions[choice.dataset.case];
      stage.dispatchEvent(new CustomEvent("changefilm", {detail:"case-reference-" + choice.dataset.case}));
      stage.removeAttribute("data-story-preview");
      choices.forEach(item => item.removeAttribute("data-story-current"));
      changePlate(image, next);
      const thumbnail = choice.querySelector("img");
      if (!thumbnail.naturalWidth) thumbnail.src = next.src;
      choices.forEach(item => item.removeAttribute("aria-current"));
      choice.setAttribute("aria-current", "true");
      status.textContent = image.alt;
    } catch {
      if (currentRequest !== request) return;
      status.classList.remove("sr");
      status.textContent = "This image couldn’t load. Select the case to try again.";
    } finally {
      if (currentRequest === request) stage.removeAttribute("aria-busy");
    }
  }

  choices.forEach(choice => {
    choice.href = "media/case-reference-" + choice.dataset.case + ".webp?v=case-backdrops";
    choice.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      stage.setAttribute("data-story-manual", "");
      preview(choice);
    });
  });
})();
