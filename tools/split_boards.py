"""Распаковывает «доски» (bundler-экспорт с холстом из фреймов) в отдельные полноэкранные страницы.
Пишет docs/samples/<автор>/screens/NN.html и docs/boards.js — список экранов для хаба."""
import re, json, base64, gzip, sys, pathlib

root = pathlib.Path(sys.argv[1])  # docs/
SRC = {  # автор -> файлы-доски в порядке показа
    'amir': ['TDN_—_UX_UI_мокап_Web_и_App_Экраны_Web_и_App.html'],
    'amir3': ['TDN_—_UX_UI_мокап_Web_и_App_Premium_—_белая_тема.html'],
    'amir4': ['TDN_—_UX_UI_мокап_Web_и_App_Premium_—_тёмная_тема.html'],
    'anwar': sorted((p.name for p in (root / 'samples/anwar').glob('*.html')), key=lambda n: re.search(r'(\d\d)[ _]·', n).group(1)),
}

def board_pages(path):
    s = path.read_text(encoding='utf8')
    scripts = {m.group(1): m.group(2) for m in re.finditer(r'<script type="__bundler/(\w+)">(.*?)</script>', s, re.S)}
    man = json.loads(scripts['manifest'])
    tpl = json.loads(scripts['template'])
    title = re.search(r'<title>(.*?)</title>', s).group(1)
    if 'about:blank#' not in tpl:  # не доска, а одиночная страница — показываем исходный файл как есть
        yield title, title, 1440, 0, None
        return
    for m in re.finditer(r'<h2>(.*?)</h2><iframe src="about:blank#([0-9a-f-]{36})"[^>]*width="(\d+)" height="(\d+)"', tpl):
        name, uid, w, h = m.group(1), m.group(2), int(m.group(3)), int(m.group(4))
        a = man[uid]
        data = base64.b64decode(a['data'])
        yield title, name, w, h, gzip.decompress(data) if a.get('compressed') else data

# /_blob/<хэш> — ссылки на сервер дизайн-инструмента, сами картинки в экспорт не попали.
# Сопоставлены по подписям и названиям товаров с теми же фото в samples/amir2/img.
BLOB = {
    # Anwar: *2.jpg — широкие кадры, без цифры — квадратные
    'd868f0465e31c5bb37bb872b7ce1848e': 'hero', '7f8c7724f1914bdd4e2f6b90d04e15c0': 'closure2',
    '49ffbad410b11625d9127f6a9a7dd2e2': 'closure', '030bedefe1e1489b92babb98dc664af8': 'sfp2',
    '0bda57068a20a09e6463563b93899412': 'sfp', '574debb8e0c35c5176f4e75e90c34048': 'ont2',
    '911120bd3c145e8a8d19ad7fdc412b7d': 'ont', '947de9bf718bccbdae62edd5f079e1d8': 'cable',
    '2ed59eaa8d80e1037650462e61a67adb': 'hero_black',
    # Amir: как в amir2/screens/web-home.html и app-home.html
    '83a2eb69e04ace80942a2e898706b8bf': 'onu_gp1705', 'ef090463ee328f7cba11f1c00e5f9e16': 'onu_gp1702',
    'a158706ff256853fece004abf681f9f7': 'sfp_bdcom', 'a0bfca819c2a335c27e5324032397459': 'mc_tplink',
    'e974991e336be0e69372d9634b0facd5': 'mc_tplink_2', 'aa8c382aea6e6d8af67ed99c21a5110b': 'srv_supermicro',
    '8f6acdd6fd352183e5e3aeacd28ec645': 'sfp_tplink', 'e4b536f4c11604af3311b58afc02c3c7': 'mc_mikrotik',
    '6842d95c6fedca97fe330af1a855ad70': 'cab_ship', '5184cedcda00dfb2c7ffb9e8c9b56622': 'ont',
    '3fe552f5b8890795fbd748dec7f4bf97': 'closure', '4f955b81c3708f538e36e6200bf39c16': 'cable',
    'd772b490ecf4506cbeedda0e9810ff14': 'sfp', 'cf5d7e84e8a31bc1d7fc9a221c59321b': 'ont2',
    '854dc30ea2bf9ecc8e6ffec9086b71ab': 'closure2', '97a6f054c87ddab40ec78bfefdec1105': 'sfp2',
    '16989e9fbb26548f8f26c55b54db8576': 'hero',
    # Amir 4: сверено по вшитым в файл светлым версиям тех же фото
    '73c9b2d599b3f057da205575e181fcde': 'hero_black', '6a40e60226e1b5a4c81664617103366c': 'scene_router',
    '537c77c473d7364ab2b6ea82343d95e5': 'scene_sfp', 'aeaff3da7d4fc079ef19cfe817fe1f6f': 'scene_closure',
    '03be0b11779ddf8f620e5ec485f16ccd': 'srv_supermicro', '35724c4215edfd59cf080d56c879ab2e': 'onu_gp1705',
    'dcfcddc6066291b368094ba7c88603c0': 'onu_gp1702', 'eb2623dd19d222d7b8f7a9e95f804961': 'sfp_bdcom',
    '75245e0ab26db85a810e4fb4ccfb0e51': 'sfp_tplink', 'ae89692666b9197f1c59efea5b2f30b2': 'mc_tplink',
    '09c2933af2db1e4336c794d48650ff29': 'mc_tplink_2', '88c14748a8732e187ca9a9bc5b6a0795': 'mc_mikrotik',
    '490e76ccfc663eede51025a9df9e70a4': 'cab_ship', '21c891a40ae54d3dbd1160c6a39483d2': 'manager-photo',
}
def fix_blobs(html: bytes) -> bytes:
    """Страница лежит в samples/<автор>/screens/, поэтому путь ../../amir2/img/."""
    # Подмена фото для светлой темы ссылается на недоступные файлы; рабочая копия этих правил вшита в саму страницу.
    light = r'\[data-theme=light\] img\[src="/_blob/[0-9a-f]{32}"\]\{content:url\(/_blob/[0-9a-f]{32}\)\}'
    sub = lambda t: re.sub(r'/_blob/([0-9a-f]{32})', lambda m: f'../../amir2/img/{BLOB[m.group(1)]}.jpg', re.sub(light, '', t))
    s = html.decode('utf8')
    def fix_manifest(m):
        man = json.loads(m.group(2))
        for a in man.values():
            if a['mime'].startswith('text'):
                d = base64.b64decode(a['data'])
                d = gzip.decompress(d) if a.get('compressed') else d
                d = sub(d.decode('utf8')).encode('utf8')
                a['data'] = base64.b64encode(gzip.compress(d) if a.get('compressed') else d).decode()
        return m.group(1) + json.dumps(man) + m.group(3)
    s = re.sub(r'(<script type="__bundler/manifest">)(.*?)(</script>)', fix_manifest, s, flags=re.S)
    s = sub(s)
    assert '/_blob/' not in s
    return s.encode('utf8')

out = {}
for author, files in SRC.items():
    d = root / 'samples' / author / 'screens'
    d.mkdir(exist_ok=True)
    groups, n = [], 0
    for f in files:
        items = []
        for title, name, w, h, html in board_pages(root / 'samples' / author / f):
            if html is None:  # одиночная страница: тоже копируем в screens/, чтобы починить картинки
                html = (root / 'samples' / author / f).read_bytes()
            n += 1
            rel = f'samples/{author}/screens/{n:02d}.html'
            (root / rel).write_bytes(fix_blobs(html))
            items.append([name, rel, w, h])
        title = re.sub(r'^TDN( Web)? — (прототип - |UX UI мокап Web и App - )?', '', title)
        items = [[re.sub(r'^TDN — ', '', x[0])] + x[1:] for x in items]
        if not title[:2].isdigit() and author == 'anwar':  # одиночная страница: номер берём из имени файла
            title = re.search(r'(\d\d)[ _]·', f).group(1) + ' · ' + title[:1].upper() + title[1:]
            items[0][0] = title
        groups.append([title, items])
    out[author] = groups
    assert n > 0, author

(root / 'boards.js').write_text('// сгенерировано tools/split_boards.py\nwindow.BOARDS = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n', encoding='utf8')
for a, g in out.items():
    print(a, sum(len(i) for _, i in g), 'screens:', [(t, [x[0] for x in i]) for t, i in g])
