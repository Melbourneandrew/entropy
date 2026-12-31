from bs4 import BeautifulSoup
import requests, time, json, random, re, pathlib

p = pathlib.Path(".cache")
p.mkdir(exist_ok=True)
s = requests.Session()
s.headers["User-Agent"] = (
    "EntropyLibrary/1.0 (https://entropy.melbourneandrew.com; curated article extracts)"
)


def get(url, params=None):
    for i in range(5):
        try:
            r = s.get(url, params=params, timeout=35)
            if r.ok:
                return r
            if r.status_code == 429:
                time.sleep(max(60, int(r.headers.get("Retry-After", "60"))))
                continue
            print(r.status_code, r.text[:80])
        except Exception as e:
            print(str(e)[:90])
        time.sleep(3 + i * 3)
    raise ValueError(url)


if not (p / "21").exists():
    (p / "21").write_bytes(
        get("https://www.gutenberg.org/cache/epub/21/pg21.txt").content
    )
base = "https://en.wikipedia.org/wiki/Wikipedia:Vital_articles/Level_4"
if not (p / "index").exists():
    (p / "index").write_bytes(get(base).content)
b = BeautifulSoup((p / "index").read_bytes(), "lxml")
topics = list(
    dict.fromkeys(
        a["href"].split("/")[-1]
        for a in b.select("a[href]")
        if re.search(r"Vital_articles/Level_4/[A-Z][a-z_]+$", a["href"])
        and "alerts" not in a["href"]
    )
)
pool = {}
for t in topics:
    f = p / t
    if not f.exists():
        f.write_bytes(get(base + "/" + t).content)
    b = BeautifulSoup(f.read_bytes(), "lxml")
    for li in b.select("ol li"):
        a = next(
            (
                a
                for a in li.select("a[title]")
                if "File:" not in a["href"]
                and ":" not in a["title"]
                and "wiki/" in a["href"]
            ),
            None,
        )
        if a:
            pool[a["title"]] = t
    print(t, len(pool))
items = list(pool)
random.Random(32).shuffle(items)
for i in range(0, len(items), 20):
    f = p / f"part{i}.json"
    if f.exists():
        continue
    r = get(
        "https://en.wikipedia.org/w/api.php",
        dict(
            action="query",
            format="json",
            formatversion=2,
            prop="extracts",
            exintro=1,
            explaintext=1,
            exlimit=20,
            exchars=850,
            redirects=1,
            titles="|".join(items[i : i + 20]),
        ),
    )
    data = r.json()
    if "query" not in data:
        print(data)
        break
    rows = [
        (
            d["title"],
            pool.get(
                d["title"],
                next(
                    (
                        pool.get(x["from"], t)
                        for x in data["query"].get("redirects", [])
                        if x["to"] == d["title"]
                    ),
                    t,
                ),
            ),
            d["extract"],
        )
        for d in data["query"]["pages"]
        if d.get("extract")
    ]
    f.write_text(json.dumps(rows, ensure_ascii=False))
    if i % 200 == 0:
        print(i, len(rows))
    time.sleep(1.5)
