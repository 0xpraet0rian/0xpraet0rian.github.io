"""Build data/portfolio.json for the portfolio site.

Reads the owner's repositories from the GitHub API and writes:
  - languages: number of repos per primary language, over public repos and the
    private repos chosen for display (hidden private repos are not counted)
  - private:   metadata for the private repos the owner chose to show, either
    listed in portfolio.config.json or tagged with the topic "portfolio"

Environment:
  TOKEN     API token (a fine-grained PAT with read-only access to the repos
            is needed to see private ones; the default Actions token only sees
            public repos)
  HAVE_PAT  "1" when TOKEN is that PAT, "0" otherwise
"""
import json
import os
import sys
import urllib.request

USER = "0xpraet0rian"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "portfolio.json")
TOKEN = os.environ["TOKEN"]
HAVE_PAT = os.environ.get("HAVE_PAT") == "1"


def api(path):
    req = urllib.request.Request(
        "https://api.github.com" + path,
        headers={
            "Authorization": "Bearer " + TOKEN,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "portfolio-data",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def load_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


previous = load_json(OUT, {})
if not HAVE_PAT and previous.get("has_private"):
    print("No PAT: keeping the existing file, which already includes private data.")
    sys.exit(0)

config = load_json(os.path.join(ROOT, "portfolio.config.json"), {})
shown = {n.lower() for n in config.get("private", [])}

def list_repos(path):
    out, page = [], 1
    while True:
        chunk = api(f"{path}{'&' if '?' in path else '?'}per_page=100&page={page}")
        out += chunk
        if len(chunk) < 100:
            return out
        page += 1


by_id = {}
if HAVE_PAT:
    for r in list_repos("/user/repos?affiliation=owner&visibility=all"):
        by_id[r["id"]] = r
# public repos are always listed, so a PAT limited to a few repos does not hide them
for r in list_repos(f"/users/{USER}/repos"):
    by_id.setdefault(r["id"], r)

repos = [r for r in by_id.values() if r["owner"]["login"].lower() == USER.lower() and not r["fork"]]

if HAVE_PAT and not any(r["private"] for r in repos):
    sys.exit("The token sees no private repos; refusing to overwrite the data file.")
missing = shown - {r["name"].lower() for r in repos}
if missing:
    print("Warning: listed in portfolio.config.json but not found:", ", ".join(sorted(missing)))

languages, private = {}, []
for r in sorted(repos, key=lambda x: x["name"].lower()):
    opted_in = r["private"] and (r["name"].lower() in shown or "portfolio" in (r.get("topics") or []))
    # only public repos and the private repos chosen for display are counted,
    # so hidden private repos leave no trace in the published file
    if r.get("language") and (not r["private"] or opted_in):
        languages[r["language"]] = languages.get(r["language"], 0) + 1
    if opted_in:
        entry = {"repo": r["name"], "language": r.get("language"), "pushed_at": r["pushed_at"]}
        if r["name"].lower() not in shown and r.get("description"):
            entry["description"] = r["description"].strip()
        if r["name"].lower() in shown or entry.get("description"):
            private.append(entry)

data = {
    "has_private": HAVE_PAT,
    "languages": dict(sorted(languages.items())),
    "private": private,
}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w", encoding="utf-8", newline="\n") as f:
    json.dump(data, f, indent=2, sort_keys=True)
    f.write("\n")
print(f"wrote {OUT}: {len(languages)} languages, {len(private)} private entries")
