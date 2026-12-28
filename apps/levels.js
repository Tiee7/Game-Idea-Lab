// Share navigation and permalink behavior, not game state.
export function levels(names, reset) {
  const picker = document.querySelector("#level"),
    next = document.querySelector("#next");
  names.forEach((title, i) =>
    picker.add(new Option(String(i + 1).padStart(2, "0") + " / " + title, i)),
  );
  const choose = (i) => {
    if (!Number.isInteger(i) || i < 0 || i >= names.length) i = 0;
    picker.value = String(i);
    if (location.protocol !== "about:") history.replaceState(null, "", "#" + (i + 1));
    reset(i);
  };
  next.onclick = () => choose((picker.selectedIndex + 1) % names.length);
  picker.onchange = () => choose(+picker.value);
  window.addEventListener("hashchange", () =>
    choose(Number(location.hash.slice(1)) - 1),
  );
  choose(Number(location.hash.slice(1)) - 1);
}
