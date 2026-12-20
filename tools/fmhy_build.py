"""Build per-category source lists (max 15 each) from markdown directory files you supply.
Usage: python3 -I fmhy_build.py VIDEO_MD READING_MD OUT   (OUT ending in .js writes fusion/sources.js format)
Expects headings like "### ► Section" followed by "* [Name](url) - note" bullet lines. Afterburn ships no such files."""
import json, re, sys
LINK = re.compile(r'\[([^\]]+)\]\((https?://[^)\s]+)\)')

def sections(md):
    out, name = {}, None
    for line in md.splitlines():
        h = re.match(r'^#{1,3} [►▷] (.+)', line)
        if h:
            name = LINK.sub(r'\1', h.group(1)).strip(); out[name] = []; continue
        if name and line.startswith('* ') and '**Note**' not in line and '↪️' not in line:
            out[name].append(line)
    return out

def entry(line):
    star = '⭐' in line[:6] or '🌟' in line[:6]
    links = LINK.findall(line)
    if not links: return None
    name, url = links[0]
    name = re.sub(r'[\u2060*]', '', name).strip()
    if any(x in url for x in ('reddit.com', 'discord', 'github.com', 't.me', 'rentry')): return None
    mirrors = [u for n, u in links[1:] if n.strip().isdigit()][:3]
    note = line.split(' - ', 1)[1] if ' - ' in line else ''
    note = re.sub(r'\s+', ' ', LINK.sub(r'\1', note)).replace('**', '').strip()[:90]
    return {'name': name, 'url': url, 'star': star, 'note': note, 'mirrors': mirrors}

def pick(lines, key=None, limit=15, first=()):
    rows = [e for e in map(entry, lines) if e]
    seen, out = set(), []
    def host(u): return re.sub(r'^www\.', '', u.split('/')[2])
    for e in first:
        out.append(e); seen.add(host(e['url']))
    def score(e):
        hit = bool(key and re.search(key, e['name'] + ' ' + e['note'], re.I))
        return (not hit, not e['star'])
    for e in sorted(rows, key=score):
        h = host(e['url'])
        if h in seen: continue
        seen.add(h); out.append(e)
        if len(out) >= limit: break
    return out

video, reading = (sections(open(p).read()) for p in sys.argv[1:3])
movies = video['Stream Aggregators'] + video['Dedicated-Server'] + video['Multi-Server']
pinned = {'name': 'Example Reader', 'url': 'https://example.com/', 'star': True, 'note': 'Optional pinned entry', 'mirrors': []}
groups = {
    'Movies': pick(movies),
    'TV series': pick(video['TV Streaming']),
    'Anime': pick(video['Anime Streaming']),
    'Drama': pick(video['Drama Streaming']),
    'Manga': pick(reading['Manga']),
    'Manhwa': pick(reading['Manga'], key=r'manhwa|webtoon|korean|manhua', first=[pinned]),
    'Comics': pick(reading['Comics']),
    'NBA live': pick(video['Live Sports'], key=r'\bNBA\b|basketball'),
    'F1 live': pick(video['Live Sports'], key=r'\bF1\b|formula|motor|racing'),
    'Other live': pick(video['Live Sports']),
    'NBA replays': pick(video['Sports Replays'], key=r'\bNBA\b|basketball'),
    'F1 replays': pick(video['Sports Replays'], key=r'\bF1\b|formula|motor|racing'),
    'Other replays': pick(video['Sports Replays']),
}
out = sys.argv[3]
if out.endswith('.js'):
    open(out, 'w').write("'use strict'\nconst WEB_DIRECTORY=" + json.dumps(groups, ensure_ascii=False) + "\n")
else:
    json.dump({'source': 'user-supplied directory files', 'groups': groups}, open(out, 'w'), ensure_ascii=False, indent=1)
for g, rows in groups.items(): print(f'{g:14} {len(rows):2}  ' + ', '.join(r['name'] for r in rows[:6]))
