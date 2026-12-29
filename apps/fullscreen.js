// Request fullscreen directly from a tap. Embedded browsers may only allow
// the in-page layout, which uses the same controls and keeps the current game.
(() => {
  const root = document.documentElement;
  let button = document.getElementById("fullscreen");
  if (!button) {
    const nav = document.querySelector("header .top .nav");
    if (!nav) return;
    button = document.createElement("button");
    button.type = "button";
    button.id = "fullscreen";
    button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>
      <path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>
    </svg><span data-fullscreen-text="退出全屏"></span>`;
    nav.before(button);
  }
  const label = button.querySelector("[data-fullscreen-text]");
  const native = () => document.fullscreenElement || document.webkitFullscreenElement;
  let previousY = 0;

  function display(active) {
    const wasActive = root.classList.contains("play-focus");
    if (active && !wasActive) previousY = window.scrollY;
    root.classList.toggle("play-focus", active);
    root.classList.toggle("page-focus", active && !native());
    button.setAttribute("aria-pressed", String(active));
    button.title = active ? "退出全屏" : "全屏";
    button.setAttribute("aria-label", button.title);
    if (label) label.textContent = active ? label.dataset.fullscreenText || "退出" : "全屏";
    if (!active && wasActive) window.scrollTo(0, previousY);
  }

  function sync() {
    display(native() === root);
  }
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  window.addEventListener("pagehide", () => display(false));
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && root.classList.contains("page-focus") &&
        !document.querySelector("dialog[open]")) {
      event.stopImmediatePropagation();
      display(false);
    }
  }, true);

  button.addEventListener("click", async () => {
    if (native()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      try {
        await exit.call(document);
      } catch {
        // The system may have already exited via Back or Escape.
      }
      sync();
    } else if (root.classList.contains("play-focus")) {
      display(false);
    } else {
      display(true);
      const enter = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!enter || (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) === false) return;
      try {
        await enter.call(root, { navigationUI: "hide" });
        if (native()) sync();
      } catch {
        // Permission denied. The page already fills the available viewport.
      }
    }
  });
  sync();
})();
