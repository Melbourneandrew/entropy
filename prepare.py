from pathlib import Path
import json, re, random

data = {}


def add(t, c, s):
    if (
        t
        and not re.search(r",,|\.\.\.|; ;|\s\.|\s:|\b(?:of|or|in|is|and|a|the)\.", s)
        and 90 <= len(s) <= 510
        and len(t) <= 60
        and not any(
            x in s
            for x in [
                "{",
                "}",
                "[",
                "]",
                "=",
                "\\",
                "…",
                "may refer to",
                "citation needed",
                "<",
                ">",
                "  ",
                "\ufffd",
                "(,",
                "()",
                "(;",
                "/ˈ",
                "ignore previous",
                "http:",
                "https:",
            ]
        )
        and s.count("(") == s.count(")")
        and s.count("“") == s.count("”")
    ):
        data.setdefault(t, [c, s])


for l in Path("stories.txt").read_text().splitlines():
    t, s = l.split("|")
    add(t, "Parables", s)
a = Path(".cache/21").read_text().split("\nThe Lion And The Mouse\n", 1)[1]
for part in re.split(r"\n{4,}", "The Lion And The Mouse\n" + a.split("*** END")[0]):
    if "\n" not in part.strip():
        continue
    t, s = part.strip().split("\n", 1)
    if (
        t.startswith(("The ", "A ", "An "))
        and len(t) < 56
        and s.strip().endswith((".", "”", "!", "?"))
    ):
        add(t, "Fables", " ".join(s.split()).replace("_", ""))
print("stories", len(data))
cats = dict(
    Physical_sciences="Physics & Earth",
    Biology_and_health_sciences="Life sciences",
    Society_and_social_sciences="Society",
    Philosophy_and_religion="Ideas",
    Everyday_life="Everyday life",
)


def clean(s):
    s = " ".join(s.split())
    for i in range(3):
        s = re.sub(r" *\([^()]*\)", "", s)
    s = re.sub(r"\s+([,;.])", r"\1", s)
    # Keep complete sentences, favor a short passage over a long definition.
    ends = [
        m.end()
        for m in re.finditer(
            r"(?<!\b[A-Z])(?<!\bDr)(?<!\bSt)(?<!\bMr)(?<!\bJr)(?<!\bvs)[.!?]”?(?= [A-Z“0-9]|$)",
            s,
        )
        if 90 <= m.end() <= 460
    ]
    if not ends:
        return ""
    return s[: min(ends, key=lambda i: abs(i - 232))]


paths = sorted(Path(".cache").glob("part*.json"))
for f in paths:
    for t, c, s in json.loads(f.read_text()):
        add(t, cats.get(c, c), clean(s))
print("sources", len(data))
rows = list(data.items())
for t, (c, s) in random.Random(0).sample(rows, 4):
    print(t, s)
Path("library.json").write_text(
    json.dumps(
        [[t, c, s] for t, (c, s) in rows[:10000]],
        ensure_ascii=False,
        separators=(",", ":"),
    )
)
