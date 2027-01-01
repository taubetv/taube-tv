#!/usr/bin/env python3
"""Taube TV - daily stream health check (stdlib only).

For every channel with an HLS link it checks that:
  1. the playlist answers and starts with #EXTM3U,
  2. a master playlist leads to a media playlist with #EXTINF entries,
  3. the first media segment is downloadable (>= 188 bytes = one TS packet).
It does NOT check the picture and does NOT bypass geo-blocks or tokens: the check runs from the
GitHub runner (USA), so a geo-restricted channel may be reported as failed although it works at home.
Result: data/health.json  {results: {id: {ok, reason, checked, fails, last_ok}}}. `fails` counts
consecutive failed days; the app marks a channel "Offline?" after 2.
"""
import argparse
import concurrent.futures as cf
import datetime
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request

UA = 'Mozilla/5.0 (X11; Linux x86_64) TaubeTV-healthcheck/1.0'
TIMEOUT = 15


def fetch(url, max_bytes=524288, rng=None):
    h = {'User-Agent': UA, 'Accept': '*/*'}
    if rng:
        h['Range'] = rng
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=TIMEOUT) as r:
        return r.status, r.geturl(), r.read(max_bytes)


def text(b):
    return b.decode('utf-8', 'replace').lstrip('\ufeff')


def lines(t):
    return [l.strip() for l in t.splitlines() if l.strip()]


def check(url):
    """Return (ok, reason)."""
    try:
        st, final, body = fetch(url)
        t = text(body)
        if '#EXTM3U' not in t[:200]:
            return False, 'not an HLS playlist'
        depth = 0
        while '#EXT-X-STREAM-INF' in t and depth < 2:           # master -> lowest-bandwidth variant
            best, bw, ls = None, None, lines(t)
            for i, l in enumerate(ls):
                if l.startswith('#EXT-X-STREAM-INF') and i + 1 < len(ls) and not ls[i + 1].startswith('#'):
                    m = re.search(r'(?:[:,])BANDWIDTH=(\d+)', l)
                    b = int(m.group(1)) if m else 0
                    if bw is None or b < bw:
                        bw, best = b, ls[i + 1]
            if not best:
                return False, 'master playlist without variants'
            st, final, body = fetch(urllib.parse.urljoin(final, best))
            t = text(body)
            depth += 1
        if '#EXTINF' not in t:
            return False, 'media playlist has no segments'
        seg = next((l for l in lines(t) if not l.startswith('#')), None)
        if not seg:
            return False, 'no segment URI'
        st, _, data = fetch(urllib.parse.urljoin(final, seg), max_bytes=4096, rng='bytes=0-4095')
        if len(data) < 188:
            return False, 'segment too small (%d B)' % len(data)
        return True, 'ok'
    except urllib.error.HTTPError as e:
        return False, 'HTTP %d' % e.code
    except urllib.error.URLError as e:
        return False, 'net: %s' % str(e.reason)[:80]
    except Exception as e:                                        # timeouts, TLS, bad URLs
        return False, '%s: %s' % (type(e).__name__, str(e)[:80])


def check_channel(c):
    l2 = c.get('live2') or []
    urls = [c['live']] + ([l2] if isinstance(l2, str) else list(l2))
    reasons = []
    for i, u in enumerate(urls):
        ok, why = check(u)
        if ok:
            return c['id'], True, 'ok' if i == 0 else 'ok (backup link %d)' % i
        reasons.append(why)
    return c['id'], False, '; '.join(reasons)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--channels', default='data/channels.json')
    ap.add_argument('--out', default='data/health.json')
    a = ap.parse_args()
    chans = [c for c in json.load(open(a.channels, encoding='utf8'))['channels'] if c.get('live')]
    prev = {}
    if os.path.exists(a.out):
        try:
            prev = json.load(open(a.out, encoding='utf8')).get('results', {})
        except Exception:
            prev = {}
    today = datetime.date.today().isoformat()
    res = {}
    with cf.ThreadPoolExecutor(max_workers=8) as ex:
        for cid, ok, why in ex.map(check_channel, chans):
            p = prev.get(cid, {})
            res[cid] = {'ok': ok, 'reason': why, 'checked': today,
                        'fails': 0 if ok else int(p.get('fails', 0)) + 1,
                        'last_ok': today if ok else p.get('last_ok')}
    out = {'generated': today,
           'note': 'Runner-side check (no picture test, geo-blocks not bypassed).',
           'results': dict(sorted(res.items()))}
    json.dump(out, open(a.out, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    bad = [c for c in chans if not res[c['id']]['ok']]
    print('%d channels, %d ok, %d failed' % (len(chans), len(chans) - len(bad), len(bad)))
    for c in bad:
        r = res[c['id']]
        print('  FAIL %-28s %s (fails=%d)' % (c['name'], r['reason'], r['fails']))


if __name__ == '__main__':
    main()
