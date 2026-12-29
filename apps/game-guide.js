import "./fullscreen.js";

// Keep the original rules in place for desktop, offline play and dynamic updates.
// The action games have their own control layouts. Town's story is live game state.
const rules = document.querySelector(".cabinet:not([data-action-controls]) > aside > .how:not(#story)");
if (rules) {
  rules.id ||= "game-rules";
  const toggle = document.createElement("button");
  toggle.id = "game-guide";
  toggle.type = "button";
  toggle.textContent = "玩法";
  toggle.setAttribute("aria-controls", rules.id);
  toggle.setAttribute("aria-expanded", "false");
  toggle.onclick = () => {
    const open = rules.classList.toggle("expanded");
    toggle.setAttribute("aria-expanded", String(open));
    if (open && document.documentElement.classList.contains("play-focus")) {
      document.querySelector("main").scrollTop = 0;
    }
  };
  document.querySelector("header .nav a").after(toggle);
  document.body.classList.add("has-guide");
}
