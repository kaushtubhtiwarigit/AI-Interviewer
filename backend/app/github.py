import base64
import os
from urllib.parse import quote

import httpx
from fastapi import HTTPException


async def project_sources(owner, names):
    headers = {"Accept": "application/vnd.github+json"}
    if os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]
    result = []
    try:
        async with httpx.AsyncClient(timeout=15, headers=headers) as client:
            for name in names:
                base = f"https://api.github.com/repos/{quote(owner, safe='')}/{quote(name, safe='')}"
                commit = await client.get(base + "/commits", params={"per_page": 1})
                if commit.status_code == 409:
                    result.append({"repository": name, "empty": True})
                    continue
                if commit.status_code != 200:
                    raise HTTPException(502, "Could not analyse repository revision")
                sha = commit.json()[0]["sha"]
                tree = await client.get(
                    base + "/git/trees/" + sha, params={"recursive": 1}
                )
                if tree.status_code != 200:
                    raise HTTPException(502, "Could not analyse repository structure")
                files = [
                    item
                    for item in tree.json().get("tree", [])
                    if item["type"] == "blob"
                ]
                selected = [
                    item
                    for item in files
                    if item["path"].lower()
                    in (
                        "readme.md",
                        "readme",
                        "readme.rst",
                        "readme.txt",
                        "package.json",
                        "requirements.txt",
                        "pyproject.toml",
                        "go.mod",
                        "cargo.toml",
                    )
                ]
                selected += [
                    item
                    for item in files
                    if item["path"].endswith((".py", ".ts", ".tsx", ".js", ".go"))
                    and not any(
                        folder in item["path"]
                        for folder in ("node_modules/", "vendor/", "dist/")
                    )
                ][:3]
                excerpts = []
                for item in selected[:7]:
                    if item.get("size", 0) > 30000:
                        continue
                    response = await client.get(base + "/git/blobs/" + item["sha"])
                    if response.status_code != 200:
                        continue
                    blob = response.json()
                    if blob.get("encoding") == "base64":
                        text = base64.b64decode(blob["content"]).decode(
                            "utf-8", errors="replace"
                        )
                        excerpts.append({"path": item["path"], "text": text[:4000]})
                result.append(
                    {
                        "repository": name,
                        "revision": sha,
                        "paths": [item["path"] for item in files[:100]],
                        "excerpts": excerpts,
                    }
                )
    except httpx.HTTPError as exc:
        raise HTTPException(502, "GitHub analysis is temporarily unavailable") from exc
    return result
