const passage = document.querySelector("article");
if (passage?.dataset.id) history.replaceState(null, "", `/?id=${passage.dataset.id}`);
document.addEventListener("keydown", (e) => {
  if (
    e.code === "Space" &&
    !e.repeat &&
    e.target === document.body &&
    window.getSelection()?.isCollapsed &&
    !e.defaultPrevented &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.shiftKey
  ) {
    e.preventDefault();
    document.getElementById("next").click();
  }
});
