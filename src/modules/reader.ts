type Passage = {
  id: string;
  title: string;
  text: string;
  author: string;
  work?: string;
  license?: string;
  source: string;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderReader(template: string, reading: Passage) {
  const label =
    reading.work ??
    (reading.license
      ? `Wikipedia · ${reading.title}`
      : reading.author === "Entropy"
        ? "Original parable"
        : "Aesop’s Fables");
  const author = reading.license ? "" : ` · ${reading.author}`;
  const source = new URL(reading.source);
  if (source.protocol !== "https:") throw new Error("Expected HTTPS source");
  const article = `<article data-id="${escapeHtml(reading.id)}">
 <h1 id="title">${escapeHtml(reading.title)}</h1>
 <p id="text">${escapeHtml(reading.text)}</p>
 <div class="source"><a id="source" href="${escapeHtml(source.href)}">${escapeHtml(label)}</a><span id="author">${escapeHtml(author)}</span></div>
 </article>`;
  return template.replace("<!-- passage -->", () => article);
}
