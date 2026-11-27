import { setupRegionPicker } from "./reservation-regions.js?v=1";

(() => {
  const dialog = document.getElementById("reservation");
  const trigger = document.querySelector(".waitlist-trigger");
  const form = dialog.querySelector("form");
  const submit = form.querySelector('[type="submit"]');
  const error = dialog.querySelector(".reservation-error");
  const success = dialog.querySelector(".reservation-success");
  const regionCode = setupRegionPicker(dialog.querySelector(".region-picker"));
  const database = "projects/lifrio/databases/(default)/documents";
  let attempt;

  trigger.addEventListener("click", () => dialog.showModal());
  dialog.querySelector(".reservation-close").addEventListener("click", () => dialog.close());
  form.addEventListener("input", ({ target }) => {
    target.setCustomValidity("");
    error.hidden = true;
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;

    const input = form.elements;
    const name = input.namedItem("name").value.trim();
    const email = input.namedItem("email").value.trim().toLowerCase();
    const countryOrRegion = regionCode();
    const phone = input.namedItem("phone").value.trim();
    const invalid = !name ? ["name", "Enter your name."]
      : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? ["email", "Enter a valid email address."]
      : !countryOrRegion ? ["countryOrRegion", "Choose a country or region from the list."]
      : phone && (!/^[+0-9(). -]{5,30}$/.test(phone) || !/\d/.test(phone)) ? ["phone", "Enter a valid phone number, or leave it blank."]
      : null;
    if (invalid) {
      const field = input.namedItem(invalid[0]);
      field.setCustomValidity(invalid[1]);
      field.reportValidity();
      return;
    }

    const details = JSON.stringify([name, email, countryOrRegion, phone]);
    if (attempt?.details !== details) attempt = { id: crypto.randomUUID(), details };
    const fields = {
      name: { stringValue: name },
      email: { stringValue: email },
      countryOrRegion: { stringValue: countryOrRegion },
    };
    if (phone) fields.phone = { stringValue: phone };

    error.hidden = true;
    submit.disabled = true;
    submit.textContent = "Joining…";
    try {
      const response = await fetch(`https://firestore.googleapis.com/v1/${database}:commit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          writes: [{
            update: { name: `${database}/reservations/${attempt.id}`, fields },
            updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
            currentDocument: { exists: false },
          }],
        }),
      });
      const result = await response.json();
      if (!response.ok && result.error?.status !== "ALREADY_EXISTS") throw new Error("Reservation failed");
      form.reset();
      form.hidden = true;
      success.hidden = false;
      if (dialog.open) success.focus();
    } catch {
      error.textContent = "We couldn’t add you to the waitlist. Please try again.";
      error.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = "Join the waitlist";
    }
  });
})();
