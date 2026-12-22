"""Check that task-specific links in the skill package reach their targets."""

from functools import lru_cache
from pathlib import Path
import re
import unittest
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
FENCE = re.compile(r"^```.*?^```[ \t]*$", re.M | re.S)
LINK = re.compile(r"\]\(([^)\s]+)\)")


@lru_cache(maxsize=None)
def headings(page):
    # These guides link to ordinary ATX headings with GitHub-style anchors.
    titles = re.findall(r"^#{1,6} +(.+)$", FENCE.sub("", page.read_text(encoding="utf-8")), re.M)
    return {re.sub(r"[^\w -]", "", title.lower().strip()).replace(" ", "-") for title in titles}


class GuideLinkTests(unittest.TestCase):
    def test_local_links_and_headings(self):
        pages = [ROOT / "AGENTS.md", ROOT / "README.md", *sorted((ROOT / "skills").rglob("*.md"))]
        for page in pages:
            prose = FENCE.sub("", page.read_text(encoding="utf-8"))
            for link in LINK.findall(prose):
                url = urlsplit(link)
                if url.scheme or url.netloc or url.path.startswith("/"):
                    continue
                with self.subTest(page=str(page.relative_to(ROOT)), link=link):
                    target = (page.parent / unquote(url.path)).resolve() if url.path else page
                    self.assertIn(ROOT, target.parents, "link outside skill package")
                    self.assertTrue(target.exists(), "missing guide or asset")
                    if url.fragment and target.suffix == ".md":
                        self.assertIn(unquote(url.fragment), headings(target))
