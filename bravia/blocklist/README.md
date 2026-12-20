# Ad and pop-up host lists

Bundled into the TV browser (`Web.java`). `prepare.py` merges them into `assets/blocklist.txt` (sorted, unique, lowercase, about 74k hosts).

| File | Source | Licence |
|---|---|---|
| `hagezi-popupads.txt` | HaGeZi DNS blocklists, Pop-Up Ads: https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/wildcard/popupads-onlydomains.txt | GPL-3.0 (HaGeZi). The list file keeps that licence. |
| `peterlowe.txt` | Peter Lowe's ad server list: https://pgl.yoyo.org/adservers/serverlist.php?hostformat=nohtml&showintro=0&mimetype=plaintext | Free for use, credit Peter Lowe (pgl.yoyo.org) |
| `extra.txt` | Extra hosts seen serving overlays during device tests | Part of this project (MIT) |

Refresh by re-downloading the first two URLs.
