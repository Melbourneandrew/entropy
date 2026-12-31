import { print } from "./art.js";
const $ = (id) => document.getElementById(id);
let current,
  timer,
  busy = false,
  saved = [];
try {
  saved = JSON.parse(localStorage.getItem("seeds") || "[]");
} catch {}
function flash(message) {
  $("notice").textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => ($("notice").textContent = ""), 2400);
}
function refresh() {
  $("total").textContent = saved.length;
  const active = saved.some((s) => s.id === current?.id);
  $("save").setAttribute("aria-pressed", String(active));
  $("save").title = active ? "Remove from saved" : "Save seed";
  $("save").setAttribute("aria-label", $("save").title);
}
async function get(path) {
  const res = await fetch(path);
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Please wait a minute before shuffling again."
        : "Could not load this seed. Try shuffling again.",
    );
  return res.json();
}
async function show(id, first = false) {
  if (busy) return;
  busy = true;
  $("next").disabled = true;
  try {
    const filter = $("topics").value;
    const q = id
      ? "?id=" + encodeURIComponent(id)
      : filter
        ? "?topic=" + encodeURIComponent(filter)
        : first
          ? "?topic=Parables"
          : "";
    let seed = await get("/random" + q);
    if (!id && current?.id === seed.id)
      seed = (await get("/random" + q + (q ? "&" : "?") + "count=2")).find(
        (s) => s.id !== current.id,
      );
    current = seed;
    $("topic").textContent = seed.topic;
    $("title").textContent = seed.title;
    $("title").classList.toggle("long", seed.title.length > 22);
    $("text").textContent = seed.text;
    $("license").hidden = !seed.license;
    $("source").textContent = seed.license
      ? "Wikipedia ↗"
      : seed.topic === "Parables"
        ? "Original by Entropy"
        : "Aesop’s Fables ↗";
    if (seed.topic === "Parables") $("source").removeAttribute("href");
    else $("source").href = seed.source;
    print(document.querySelector("canvas"), seed.id);
    history.replaceState(null, "", "/?id=" + seed.id);
    refresh();
  } catch (e) {
    if (!current) $("title").textContent = "Try another seed";
    flash(e.message);
  } finally {
    busy = false;
    $("next").disabled = false;
  }
}
$("next").onclick = () => show();
$("topics").onchange = () => show();
document.addEventListener("keydown", (e) => {
  if (
    e.code === "Space" &&
    !e.repeat &&
    !$("dialog").open &&
    !["SELECT", "BUTTON", "A"].includes(e.target.tagName)
  ) {
    e.preventDefault();
    show();
  }
});
$("save").onclick = () => {
  if (!current) return;
  const { id, title } = current;
  const active = saved.some((s) => s.id === id);
  saved = active ? saved.filter((s) => s.id !== id) : [{ id, title }, ...saved];
  refresh();
  try {
    localStorage.setItem("seeds", JSON.stringify(saved));
    flash(active ? "Removed from saved" : "Saved in this browser");
  } catch {
    flash("Storage unavailable. Changes last for this session.");
  }
};
async function copy(str, message) {
  try {
    await navigator.clipboard.writeText(str);
    flash(message);
  } catch {
    window.prompt("Copy this text", str);
  }
}
$("copyText").onclick = () =>
  current &&
  copy(
    [
      current.title,
      current.text,
      current.author,
      current.source,
      current.license,
      current.changes,
    ]
      .filter(Boolean)
      .join("\n"),
    "Seed copied",
  );
$("share").onclick = () => current && copy(location.href, "Link copied");
$("curl").onclick = () =>
  copy("curl https://entropy.melbourneandrew.com/random", "Command copied");
document.querySelectorAll("[data-open]").forEach(
  (b) =>
    (b.onclick = () => {
      $("content").replaceChildren($(b.dataset.open).content.cloneNode(true));
      if ($("list")) {
        if (!saved.length)
          $("list").textContent = "Bookmark a seed to keep it in this browser.";
        for (const seed of saved) {
          const btn = document.createElement("button");
          btn.textContent = seed.title;
          btn.onclick = () => {
            $("dialog").close();
            $("topics").value = "";
            show(seed.id);
          };
          $("list").append(btn);
        }
      }
      $("dialog").showModal();
    }),
);
refresh();
get("/topics")
  .then(({ count, topics }) => {
    $("count").textContent = count.toLocaleString("en-US");
    for (const t of topics) $("topics").add(new Option(t, t));
  })
  .catch(() => flash("Topic filters are unavailable."));
show(new URLSearchParams(location.search).get("id"), true);
