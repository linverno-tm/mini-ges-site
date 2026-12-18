"""Production build: minified CSS/JS with cache-busting, templated URLs, web assets only.

Usage:  python build.py            ->  dist/ (upload its contents to any static host)
        SITE_URL=https://miniges.uz/ python build.py

Needs Node.js (esbuild is fetched by npx on first run) and Python 3.8+.
"""
import base64, datetime, hashlib, html, json, os, re, shutil, subprocess, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tools'))
import i18n  # noqa: E402  (tools/i18n.py)

# Public address of the site, with a trailing slash. Change it here (or via the
# SITE_URL env var) once the domain is bought; everything else follows.
SITE_URL = os.environ.get('SITE_URL', 'https://linverno.uz/mini-ges-site/')

ROOT = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(ROOT, 'dist')
NPX = 'npx.cmd' if os.name == 'nt' else 'npx'
ESBUILD = 'esbuild@0.24.0'


def esbuild(src, out, *extra):
    subprocess.run([NPX, '--yes', ESBUILD, os.path.join(ROOT, src), '--minify', *extra,
                    '--outfile=' + os.path.join(DIST, out)], check=True)


def fingerprint(rel):
    return hashlib.md5(open(os.path.join(DIST, rel), 'rb').read()).hexdigest()[:8]


def template(text):
    return (text.replace('%SITE_URL%', SITE_URL)
                .replace('%BUILD_DATE%', datetime.date.today().isoformat()))


def write(rel, text):
    open(os.path.join(DIST, rel), 'w', encoding='utf-8', newline='\n').write(text)


# ---------------------------------------------------------------- industry news (data/news.json, tools/fetch_news.py)
NEWS_SHOWN, NEWS_MAX = 8, 24
NEWS_L = {
    'uz': {'filters': 'Mavzu bo‘yicha saralash',
           'all': 'Barchasi', 'more': 'Yana ko‘rsatish', 'less': 'Qisqartirish', 'newtab': 'yangi oynada ochiladi',
           'empty': 'Hozircha yangi xabar yo‘q.',
           'tags': {'tariff': 'Tarif', 'law': 'Qonunchilik', 'invest': 'Investitsiya', 'project': 'Loyihalar', 'news': 'Soha'},
           'months': 'yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr'.split(),
           'date': '{d}-{m}, {y}'},
    'ru': {'filters': 'Фильтр по теме',
           'all': 'Все', 'more': 'Показать ещё', 'less': 'Свернуть', 'newtab': 'откроется в новом окне',
           'empty': 'Пока нет новых сообщений.',
           'tags': {'tariff': 'Тарифы', 'law': 'Законодательство', 'invest': 'Инвестиции', 'project': 'Проекты', 'news': 'Отрасль'},
           'months': 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'.split(),
           'date': '{d} {m} {y}'},
    'en': {'filters': 'Filter by topic',
           'all': 'All', 'more': 'Show more', 'less': 'Show less', 'newtab': 'opens in a new window',
           'empty': 'No news yet.',
           'tags': {'tariff': 'Tariffs', 'law': 'Regulation', 'invest': 'Investment', 'project': 'Projects', 'news': 'Industry'},
           'months': 'January February March April May June July August September October November December'.split(),
           'date': '{d} {m} {y}'},
    'zh': {'filters': '按主题筛选',
           'all': '全部', 'more': '显示更多', 'less': '收起', 'newtab': '在新窗口打开',
           'empty': '暂无新消息。',
           'tags': {'tariff': '电价', 'law': '政策法规', 'invest': '投资', 'project': '项目', 'news': '行业'},
           'months': [f'{n}月' for n in range(1, 13)],
           'date': '{y}年{m}{d}日'},
}


def same_story_xlang(a, b):
    """Uzbek and Russian headlines of one story share figures (13 ta GES / 13 ГЭС), not words."""
    nums = lambda t: {n.replace(',', '.') for n in re.findall(r'\d+(?:[.,]\d+)?', t)
                      if len(n) >= 2 and not re.fullmatch(r'(?:19|20)\d\d', n)}
    days = abs((datetime.date.fromisoformat(a['date']) - datetime.date.fromisoformat(b['date'])).days)
    return days <= 2 and bool(nums(a['title']) & nums(b['title']))


# Uzbek Cyrillic -> Latin (official 1995 alphabet), so the Uzbek page reads in one script
_CYR = dict(zip('абвгджзийклмнопрстуфхшщчъыьэюяёўқғҳ',
                'a b v g d j z i y k l m n o p r s t u f x sh sh ch ʼ i _ e yu ya yo o‘ q g‘ h'.split()))
_VOWEL = set('аеёиоуўэюяaeiou')


def uz_latin(text):
    if not re.search(r'[А-Яа-яЁёЎўҚқҒғҲҳ]', text):
        return text
    out = []
    for n, ch in enumerate(text):
        low = ch.lower()
        prev = text[n - 1].lower() if n else ' '
        if low == 'е':
            rep = 'ye' if not prev.isalpha() or prev in _VOWEL or prev == 'ъ' else 'e'
        elif low == 'ц':
            rep = 'ts' if prev in _VOWEL else 's'
        elif low in _CYR:
            rep = _CYR[low].replace('_', '')
        else:
            out.append(ch)
            continue
        if ch != low:   # capital: whole word in caps (ГЭС -> GES) or just the first letter (Шаҳар -> Shahar)
            nxt = text[n + 1] if n + 1 < len(text) else ''
            rep = rep.upper() if nxt.isupper() or prev.isupper() else rep[:1].upper() + rep[1:]
        out.append(rep)
    return ''.join(out)


def same_story_uz(a, b):
    """One story in Latin and in Cyrillic (or retold by two outlets): close dates, mostly the same word stems."""
    def stems(t):
        t = t.lower().translate(str.maketrans({'ö': 'o', 'ğ': 'g', 'ş': 's', 'ç': 'c', 'ı': 'i'}))
        t = re.sub(r'[‘’ʼʻ\'`]|(?<=[sc])h', '', t)
        return {w[:5] for w in re.findall(r'\w{4,}', t)}
    days = abs((datetime.date.fromisoformat(a['date']) - datetime.date.fromisoformat(b['date'])).days)
    sa, sb = stems(a['title']), stems(b['title'])
    if sa and sa == sb:      # the same headline published again later
        return True
    return days <= 3 and bool(sa and sb) and len(sa & sb) / min(len(sa), len(sb)) >= 0.5


def same_story_brand(a, b):
    """A Cyrillic headline naming a company in Latin letters (Fitch, LinkMaster) on the same days: one story."""
    days = abs((datetime.date.fromisoformat(a['date']) - datetime.date.fromisoformat(b['date'])).days)
    latin = lambda t: {w.lower() for w in re.findall(r'[A-Za-z]{5,}', t)} if re.search(r'[А-Яа-я]', t) else set()
    words = lambda t: {w.lower() for w in re.findall(r'[A-Za-z]{5,}', t)}
    return days <= 2 and bool(latin(a['title']) & words(b['title']) or latin(b['title']) & words(a['title']))


def clean_title(t):
    m = re.fullmatch(r'(.{15,}?)\s*\1', t)     # some feeds send the headline twice in one field
    return m.group(1) if m else t


def render_news(lang):
    """Static HTML for the news section: no request to a third party when the page opens."""
    esc = html.escape
    t = NEWS_L[lang]
    path = os.path.join(ROOT, 'data', 'news.json')
    data = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {'updated': '', 'items': []}
    items = [dict(i, title=clean_title(i['title'])) for i in data['items'] if i['url'].startswith('https://')]
    if lang == 'ru':
        items = [i for i in items if i['lang'] == 'ru']      # Russian readers: Russian headlines only
    # Uzbek page: both languages, Uzbek first within a day (Latin original before a Cyrillic copy);
    # Uzbek Cyrillic is shown in Latin. A second copy of one story (other script, other outlet,
    # Russian retelling, the same headline weeks later) is dropped on every page.
    items.sort(key=lambda i: (i['date'], i['lang'] == 'uz', not re.search(r'[А-Яа-яЎўҚқҒғҲҳ]', i['title'])), reverse=True)
    kept, seen = [], []
    for i in items:
        if i['lang'] == 'uz':
            i = dict(i, title=uz_latin(i['title']))
        dup = any(same_story_brand(i, x) or (same_story_uz(i, x) if x['lang'] == i['lang'] else
                  i['lang'] == 'ru' and same_story_xlang(i, x)) for x in seen)
        seen.append(i)
        if not dup:
            kept.append(i)
    items = kept
    items = items[:NEWS_MAX]

    def day(iso):
        d = datetime.date.fromisoformat(iso)
        return f'<time datetime="{iso}">{t["date"].format(d=d.day, m=t["months"][d.month - 1], y=d.year)}</time>'

    if not items:
        return f'<p class="news__empty">{t["empty"]}</p>'
    out = []
    counts = {}
    for i in items:
        counts[i['tag']] = counts.get(i['tag'], 0) + 1
    chips = [f'<button type="button" class="nchip is-on" data-tag="all" aria-pressed="true">{t["all"]}<sup>{len(items)}</sup></button>']
    chips += [f'<button type="button" class="nchip" data-tag="{k}" aria-pressed="false">{v}<sup>{counts[k]}</sup></button>'
              for k, v in t['tags'].items() if counts.get(k)]
    out.append(f'<div class="news__chips" role="group" aria-label="{t["filters"]}" data-reveal>{"".join(chips)}</div>')
    out.append('<ul class="news__list" id="newsList">')
    for n, i in enumerate(items):
        more = n >= NEWS_SHOWN
        attrs = ' class="ncard ncard--more"' if more else ' class="ncard" data-reveal'
        title_lang = f' lang="{i["lang"]}"' if i['lang'] != lang else ''
        out.append(
            f'<li{attrs} data-tag="{esc(i["tag"])}"><a class="ncard__a" href="{esc(i["url"])}" target="_blank" rel="noopener noreferrer nofollow">'
            f'<span class="ncard__meta mono"><b class="ncard__tag ncard__tag--{esc(i["tag"])}">{t["tags"].get(i["tag"], i["tag"])}</b>{day(i["date"])}</span>'
            f'<span class="ncard__title"{title_lang}>{esc(i["title"])}</span>'
            f'<span class="ncard__src">{esc(i["source"])}<span class="sr-only"> ({t["newtab"]})</span>'
            f'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg></span></a></li>')
    out.append('</ul>')
    if len(items) > NEWS_SHOWN:
        out.append(f'<button type="button" class="btn btn--brand btn--sm news__more" id="newsMore" aria-expanded="false" aria-controls="newsList"'
                   f' data-less="{t["less"]}"><span>{t["more"]}</span></button>')
    return '\n'.join(out)


def copy_tree(rel, keep):
    for dirpath, _, files in os.walk(os.path.join(ROOT, rel)):
        for f in files:
            if keep(f):
                s = os.path.join(dirpath, f)
                d = os.path.join(DIST, os.path.relpath(s, ROOT))
                os.makedirs(os.path.dirname(d), exist_ok=True)
                shutil.copy2(s, d)


_hashes = {}


def versioned(text):
    """Every local media / font URL gets ?v=<content hash>, so hosts can cache it for a year (_headers)."""
    def add(m):
        rel = m.group(2)
        path = os.path.join(ROOT, rel)
        if rel not in _hashes:
            _hashes[rel] = hashlib.md5(open(path, 'rb').read()).hexdigest()[:8] if os.path.isfile(path) else None
        return m.group(0) + (f'?v={_hashes[rel]}' if _hashes[rel] else '')
    return re.sub(r'((?:\.\./)*)(assets/[\w./-]+\.(?:webp|jpg|png|mp4|webm|glb|woff2))(?![\w?])', add, text)


def lqip(html):
    """Paint each lazy image's tiny blurred preview (data/lqip.json, tools/lqip.py) as its background."""
    path = os.path.join(ROOT, 'data', 'lqip.json')
    if not os.path.exists(path):
        return html
    previews = json.load(open(path, encoding='utf-8'))

    def add(m):
        tag = m.group(0)
        late = re.search(r'\sdata-src="([^"]+)"', tag)     # fetched later by main.js: the preview is its src until then
        if late:
            uri = previews.get(late.group(1).split('?')[0])
            return re.sub(r'\ssrc="data:[^"]*"', f' src="{uri}"', tag) if uri else tag
        src = re.search(r'\ssrc="([^"]+)"', tag)
        uri = src and previews.get(src.group(1).split('?')[0])
        if not uri or ' style="' in tag:
            return tag
        return tag[:-1].rstrip('/').rstrip() + f' style="background:url({uri}) center/cover no-repeat">'
    return re.sub(r'<img[^>]*(?:loading="lazy"|fetchpriority="high")[^>]*>', add, html)


def main():
    assert SITE_URL.endswith('/'), 'SITE_URL must end with a slash'
    shutil.rmtree(DIST, ignore_errors=True)
    os.makedirs(DIST, exist_ok=True)

    esbuild('js/main.js', 'js/main.js', '--target=es2019')
    esbuild('js/boot.js', 'js/boot.js', '--target=es2019')
    esbuild('css/style.css', 'css/style.css')

    css_v, js_v = fingerprint('css/style.css'), fingerprint('js/main.js')
    source = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    source = lqip(source)

    # First paint needs only the HTML: the CSS (~9 KB gzip) and the tiny boot script are inlined,
    # saving two round trips on a phone. The inline boot script is allowed by its CSP hash.
    css_inline = open(os.path.join(DIST, 'css/style.css'), encoding='utf-8').read().strip()
    boot_inline = open(os.path.join(DIST, 'js/boot.js'), encoding='utf-8').read().strip()
    boot_hash = base64.b64encode(hashlib.sha256(boot_inline.encode('utf-8')).digest()).decode()
    assert '</style' not in css_inline and '</script' not in boot_inline

    def finish(html):
        # AV1 WebM next to each clip that has one (main.js picks it where it decodes smoothly, MP4 otherwise)
        def av1(m):
            webm = re.sub(r'\.mp4$', '.webm', m.group(2))
            if not os.path.exists(os.path.join(ROOT, webm.replace('../', '', 1))):
                return m.group(0)
            return f'{m.group(0)} data-av1{m.group(1)}="{webm}"'
        html = re.sub(r'data-src(-sm)?="([^"]+\.mp4)"', av1, html)
        html = versioned(html)
        html = re.sub(r'src="((?:\.\./)?js/main\.js)"', rf'src="\1?v={js_v}"', html)
        html = re.sub(r'(src="(?:\.\./)?js/vendor/[^"?]+)"', r'\1?v=1"', html)
        html = re.sub(r'\n\s*\n', '\n', html)
        # url(../assets/...) in the CSS is relative to css/; inline it is relative to the page
        css_here = css_inline if 'src="../js/main.js' in html else css_inline.replace('url(../assets/', 'url(assets/')
        css_here = versioned(css_here)
        html, n1 = re.subn(r'<link rel="stylesheet" href="(?:\.\./)?css/style\.css">', lambda m: f'<style>{css_here}</style>', html)
        html, n2 = re.subn(r'<script src="(?:\.\./)?js/boot\.js"></script>', lambda m: f'<script>{boot_inline}</script>', html)
        html, n3 = re.subn(r"script-src 'self'", lambda m: f"script-src 'self' 'sha256-{boot_hash}'", html, count=1)
        assert n1 == n2 == n3 == 1, (n1, n2, n3)
        return html

    write('index.html', finish(template(source)).replace('<!--NEWS-->', render_news('uz')))

    # Russian and English pages: same source, translated at build time, one folder deeper
    for code, locale in (('ru', 'ru_RU'), ('en', 'en_US'), ('zh', 'zh_CN')):
        page, missing = i18n.translate(source, code)
        assert not missing, f'untranslated for {code}: {missing[:5]}'
        page = page.replace('<html lang="uz"', f'<html lang="{code}"', 1)
        page = page.replace('content="uz_UZ"', f'content="{locale}"')
        page = page.replace('<link rel="canonical" href="%SITE_URL%">', f'<link rel="canonical" href="%SITE_URL%{code}/">')
        page = page.replace('<meta property="og:url" content="%SITE_URL%">', f'<meta property="og:url" content="%SITE_URL%{code}/">')
        page = page.replace('href="./" hreflang="uz" lang="uz" aria-current="page"', 'href="./" hreflang="uz" lang="uz"')
        page = page.replace(f'href="{code}/" hreflang="{code}" lang="{code}"', f'href="{code}/" hreflang="{code}" lang="{code}" aria-current="page"')
        page = re.sub(r'(\s(?:src|href|data-src|data-src-sm|poster|data-poster)=")(?!https?:|//|#|data:|tel:|mailto:|%SITE_URL%|/|\.\./)', r'\1../', page)
        # srcset, data-srcset and the hero preload's imagesrcset (missing it made /ru/ and /en/ preload a 404)
        page = re.sub(r'(\s(?:data-|image)?srcset=")([^"]+)"', lambda m: m.group(1) + ', '.join(
            p.strip() if p.strip().startswith(('http', '/', 'data:')) else '../' + p.strip()
            for p in m.group(2).split(',')) + '"', page)
        page = page.replace(f'href="../{code}/"', 'href="./"').replace('href=".././"', 'href="../"')
        os.makedirs(os.path.join(DIST, code), exist_ok=True)
        write(f'{code}/index.html', finish(template(page)).replace('<!--NEWS-->', render_news(code)))

    for name in ('404.html', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest'):
        write(name, versioned(template(open(os.path.join(ROOT, name), encoding='utf-8').read())))

    # Cloudflare Pages reads _headers (GitHub Pages ignores it): every asset URL carries ?v=<hash>,
    # so media, fonts and scripts are cached for a year; pages and the service worker are always revalidated.
    write('_headers', '\n'.join([
        '/assets/*', '  Cache-Control: public, max-age=31536000, immutable',
        '/js/*', '  Cache-Control: public, max-age=31536000, immutable',
        '/sw.js', '  Cache-Control: no-cache',
        '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin',
        '  Permissions-Policy: camera=(), microphone=(), geolocation=()', '']))

    # service worker: version = content hash of the pages, precache the shell (not the photos)
    build_id = hashlib.md5((css_v + js_v + open(os.path.join(DIST, 'index.html'), 'rb').read().hex()[:4000]).encode()).hexdigest()[:10]
    precache = ['./', 'ru/', 'en/', f'js/main.js?v={js_v}', 'manifest.webmanifest'] + [versioned(a) for a in (
                'assets/fonts/unbounded-latin.woff2', 'assets/logo-ulugnor.webp', 'assets/logo-baliqchi.webp', 'assets/favicon.png')]
    sw = open(os.path.join(ROOT, 'sw.js'), encoding='utf-8').read()
    sw = sw.replace('%BUILD_ID%', build_id)
    sw = re.sub(r'/\*PRECACHE\*/.*?/\*END\*/', json.dumps(precache), sw, flags=re.S)
    write('sw.js', sw)

    # only what pages reference: web images + icons (source PNG logos stay out). Films are big: a clip is
    # copied only if a page, the CSS or the script names it (18.12: old AI clips no longer on the page stay out).
    src_text = ''.join(open(os.path.join(ROOT, p), encoding='utf-8').read() for p in ('index.html', '404.html', 'css/style.css', 'js/main.js'))
    used_clips = set(re.findall(r'([\w.-]+\.(?:mp4|webm))', src_text))
    copy_tree('assets', lambda f: (f.endswith(('.webp', '.jpg', '.glb', '.woff2')) and '-hd.' not in f)
              or (f.endswith(('.mp4', '.webm')) and f in used_clips)
              or f in ('favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'))
    copy_tree('js/vendor', lambda f: f.endswith('.js'))
    shutil.copy2(os.path.join(ROOT, '.htaccess'), os.path.join(DIST, '.htaccess'))

    leftovers = [p for p in ('index.html', 'ru/index.html', 'en/index.html', '404.html', 'robots.txt', 'sitemap.xml')
                 if '%SITE_URL%' in open(os.path.join(DIST, p), encoding='utf-8').read()]
    assert not leftovers, f'untemplated placeholders in {leftovers}'

    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(DIST) for f in fs)
    print(f'dist ready for {SITE_URL}: {total / 1024 / 1024:.1f} MB')


if __name__ == '__main__':
    main()
