const $ = (id) => document.getElementById(id);
const next = $("next");
$("about").onclick = () => $("info").showModal();
$("title").textContent = "Drawing a seed…";
let current;
async function show(id, first = false) {
  if (next.disabled) return;
  next.disabled = true;
  $("notice").textContent = "";
  try {
    const query = id
      ? "?id=" + encodeURIComponent(id)
      : first
        ? "?topic=Parables"
        : "";
    const res = await fetch("/random" + query);
    if (!res.ok) throw new Error(String(res.status));
    const seed = await res.json();
    current = seed.id;
    $("title").textContent = seed.title;
    $("text").textContent = seed.text;
    $("license").hidden = !seed.license;
    $("source").textContent = seed.license
      ? "Wikipedia ↗"
      : seed.topic === "Parables"
        ? "Original by Entropy"
        : "Aesop’s Fables ↗";
    if (seed.topic === "Parables") $("source").removeAttribute("href");
    else $("source").href = seed.source;
    history.replaceState(null, "", "/?id=" + seed.id);
  } catch (e) {
    if (!current) $("title").textContent = "Couldn’t load this reading";
    $("notice").textContent =
      e.message === "429"
        ? "Please wait a minute before shuffling again."
        : "Try shuffling again.";
  } finally {
    next.disabled = false;
  }
}
next.onclick = () => show();
document.addEventListener("keydown", (e) => {
  if (
    e.code === "Space" &&
    !e.repeat &&
    !$("info").open &&
    e.target === document.body &&
    window.getSelection()?.isCollapsed &&
    !e.defaultPrevented &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.shiftKey
  ) {
    e.preventDefault();
    show();
  }
});
show(new URLSearchParams(location.search).get("id"), true);
