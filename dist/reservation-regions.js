const codes = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS " +
  "MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS " +
  "RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
).split(" ");
const names = new Intl.DisplayNames(["en"], { type: "region" });
const regions = codes.map(code => ({ code, name: names.of(code) }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));
const searchText = value => value.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toUpperCase();
const alias = query => query === "UK" ? "GB" : query === "USA" ? "US" : query;

export function setupRegionPicker(picker) {
  const input = picker.querySelector("input");
  const list = picker.querySelector('[role="listbox"]');
  const empty = picker.querySelector(".region-empty");
  let matches = [];
  let active = -1;

  function selectedRegion() {
    const query = searchText(input.value);
    return regions.find(region => region.code === alias(query) || searchText(region.name) === query);
  }

  function closeList() {
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    list.hidden = true;
    empty.hidden = true;
    active = -1;
  }

  function showList(query = "") {
    matches = regions.filter(region => region.code === alias(query) || searchText(region.name).includes(query));
    const codeMatch = matches.findIndex(region => region.code === alias(query));
    if (codeMatch > 0) matches.unshift(...matches.splice(codeMatch, 1));
    const options = matches.map(region => {
      const option = document.createElement("li");
      option.id = `reservation-option-${region.code}`;
      option.dataset.region = region.code;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.textContent = region.name;
      return option;
    });
    list.replaceChildren(...options);
    list.scrollTop = 0;
    list.hidden = !options.length;
    empty.hidden = Boolean(options.length);
    input.setAttribute("aria-expanded", "true");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }

  function choose(region) {
    input.value = region.name;
    input.setCustomValidity("");
    closeList();
  }

  input.addEventListener("focus", () => {
    showList(selectedRegion() ? "" : searchText(input.value));
    if (selectedRegion()) input.select();
  });
  input.addEventListener("click", () => {
    if (input.getAttribute("aria-expanded") === "false") showList(selectedRegion() ? "" : searchText(input.value));
  });
  input.addEventListener("input", () => showList(searchText(input.value)));
  input.addEventListener("blur", closeList);
  list.addEventListener("mousedown", event => event.preventDefault());
  list.addEventListener("click", event => {
    const option = event.target.closest("[data-region]");
    if (option) choose(matches.find(region => region.code === option.dataset.region));
  });

  input.addEventListener("keydown", event => {
    const open = input.getAttribute("aria-expanded") === "true";
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      const region = matches[active] ?? selectedRegion() ?? (matches.length === 1 ? matches[0] : null);
      if (region) choose(region);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) showList(selectedRegion() ? "" : searchText(input.value));
      if (!matches.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = active < 0 ? (step > 0 ? 0 : matches.length - 1)
        : Math.max(0, Math.min(matches.length - 1, active + step));
      list.children[active]?.setAttribute("aria-selected", "false");
      const option = list.children[next];
      option.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", option.id);
      const box = option.getBoundingClientRect();
      const viewport = list.getBoundingClientRect();
      if (box.bottom > viewport.bottom) list.scrollTop += box.bottom - viewport.bottom;
      if (box.top < viewport.top) list.scrollTop -= viewport.top - box.top;
      active = next;
    }
  });

  return () => selectedRegion()?.code;
}
