"""사례 페이지와 상세 PDF의 도식. 글과 수치는 content.json, 배치는 이 파일이 맡는다."""
import re
from html import escape

INK, GRAY, LINE, BLUE, SKY, PALE = '#0a0c10', '#5a6072', '#c8ccd4', '#2f5fd0', '#a6d6f0', '#d9edf9'

# 아이콘은 중심이 (0, 0)인 44px 칸에 그린다. 색은 바깥 g의 stroke를 따른다.
ICONS = {
    'doc': '<path d="M-17-22H7L17-12V22H-17z"/><path d="M7-22v10h10M-9-2H9M-9 6H9M-9 14H3"/>',
    'docs': '<path d="M-20-22H4v36h-24z"/><path d="M-10-14H10L20-4V22H-10z"/><path d="M-3 4h16M-3 12h16"/>',
    'folder': '<path d="M-22-16h15l5 6h24v26h-44z"/>',
    'db': '<path d="M-18-14v28c0 10 36 10 36 0v-28"/><ellipse cy="-14" rx="18" ry="7"/><path d="M-18 0c0 10 36 10 36 0"/>',
    'server': '<path d="M-20-20h40v17h-40zM-20 3h40v17h-40z"/><path d="M-13-11.500h2M-13 11.500h2M-3-11.500h16M-3 11.500h16"/>',
    'ai': '<path d="M-15-15h30v30h-30z"/><path d="M-8-15v-7M0-15v-7M8-15v-7M-8 22v-7M0 22v-7M8 22v-7M-22-8h7M-22 0h7M-22 8h7M15-8h7M15 0h7M15 8h7M-6 0h12M0-6v12"/>',
    'user': '<circle cy="-10" r="10"/><path d="M-20 22c0-26 40-26 40 0z"/>',
    'check': '<circle r="21"/><path d="M-9 1l6 7L9-7"/>',
    'x': '<circle r="21"/><path d="M-7-7L7 7M7-7L-7 7"/>',
    'pause': '<circle r="21"/><path d="M-5-8V8M5-8V8"/>',
    'ask': '<path d="M0-26L28 0 0 26-28 0z"/><path d="M-6-5c0-9 13-8 12 0 0 5-6 5-6 10M0 11v1"/>',
    'lock': '<path d="M-16-4h32v25h-32zM-10-4v-8c0-13 20-13 20 0v8M0 6v6"/>',
    'key': '<circle cx="-10" r="10"/><path d="M0 0h22v9M12 0v7"/>',
    'search': '<circle cx="-4" cy="-4" r="15"/><path d="M7 7l14 14"/>',
    'shield': '<path d="M0-22l18 7v13c0 12-8 19-18 24-10-5-18-12-18-24v-13z"/><path d="M-8 0l6 6L8-6"/>',
    'clock': '<circle r="21"/><path d="M0-12V0l8 6"/>',
    'list': '<path d="M-21-18h42v9h-42zM-21-4.500h42v9h-42z"/><path d="M-21 9h42v9h-42z" fill="#2f5fd0" stroke="#2f5fd0"/>',
    'web': '<path d="M-22-18h44v36h-44zM-22-8h44M-16-13h1M-10-13h1"/><path d="M-13 1h26M-13 9h16"/>',
    'tag': '<path d="M-20-18H0L20 2 2 20-20-2z"/><circle cx="-10" cy="-8" r="3"/>',
    'route': '<path d="M-22 0h12M-10 0l14-14H20M-10 0h30M-10 0L4 14h16M15-19l5 5-5 5M15-5l5 5-5 5M15 9l5 5-5 5"/>',
    'queue': '<path d="M-22-12h12v24h-12zM-6-12H6v24H-6zM10-12h12v24H10z"/>',
    'workers': '<path d="M-21-21h18v18h-18zM3-21h18v18H3zM-21 3h18v18h-18zM3 3h18v18H3z"/>',
    'merge': '<path d="M-21-18h16v8h-16zM-21-4h16v8h-16zM-21 10h16v8h-16zM-2 0h9M3-4l4 4-4 4"/><path d="M11-6h11V6H11z" fill="#2f5fd0" stroke="#2f5fd0"/>',
    'link': '<path d="M-4-8h-8c-11 0-11 16 0 16h8M4-8h8c11 0 11 16 0 16H4M-8 0H8"/>',
    'table': '<path d="M-21-17h42v34h-42zM-21-6h42M-21 5h42M-7-17v34M7-17v34"/>',
    'image': '<path d="M-21-17h42v34h-42z"/><circle cx="-10" cy="-7" r="3"/><path d="M-21 11l12-10 8 7 9-13 13 14"/>',
    'receipt': '<path d="M-15-22h30v44l-6-5-5 5-4-5-5 5-5-5-5 5z"/><path d="M-8-11H8M-8-2H8M-8 7h8"/>',
    'eye': '<path d="M-22 0c12-19 32-19 44 0-12 19-32 19-44 0z"/><circle r="6"/>',
    'redo': '<path d="M17-9A19 19 0 1 0 19 5M19-20v12H7"/>',
}

# 노드: 아이콘@x,행  (뒤에 *: 강조, -: 흐리게, r: 글을 오른쪽에)
# 연결: 시작 종류 끝[:라벨]  종류는 > 기본, = 강조, . 점선. 앞 글자는 꺾는 방식
#   (없음: 옆으로 나가 꺾기 / v: 아래로 나가 위로 들어가기 / d: 아래로 나가 옆으로 들어가기 / u: 옆으로 나가 아래에서 들어가기)
def pairs(*marks):
    """왼쪽 상황과 오른쪽 결과를 한 줄씩 잇는다. *가 붙은 결과는 강조한다."""
    nodes = ' '.join(f'{left}@30,{i}r {right.rstrip("*")}@370,{i}r{"*" if right.endswith("*") else "-"}' for i, (left, right) in enumerate(marks))
    return nodes, ' '.join(f'{2 * i}{"=" if right.endswith("*") else ">"}{2 * i + 1}' for i, (_, right) in enumerate(marks))


LAYOUTS = {
    'shopping-service': ('web@100,0 server@380,0 db@660,0* receipt@380,1', '0>1 1=2 1>3'),
    'attendance-tool': ('doc@95,0 web@285,0 server@475,0 check@665,0*', '0>1 1>2 2=3'),
    'choose-selector': ('ask@70,1 pause@260,0r- x@260,1r- check@260,2r*', '0.1 0.2 0=3'),
    'choose-cancel': ('ask@70,1 x@260,0r- x@260,1r- check@260,2r*', '0.1 0.2 0=3'),
    'choose-profile': ('ask@70,1 x@260,0r- pause@260,1r- check@260,2r*', '0.1 0.2 0=3'),
    'fixed-search': ('search@95,0 link@285,0 list@475,0* docs@665,0 pause@190,1- doc@570,1-', '0>1 1=2 2>3'),
    'skill-flow': ('user@60,0 ai@233,0 shield@407,0 db@580,0* user@60,1 route@190,1 doc@320,1 shield@450,1 ask@580,1 check@700,1* folder@320,2 x@700,2-',
                   '0>1 1>2 2=3 3v.5:0 4>5 5>6 5>10 6>7 7>8 10>8 8=9:1 8>11:2'),
    'skill-version': ('user@76,0 web@228,0 docs@380,0 tag@532,0 check@684,0*', '0>1 1>2 2>3 3=4'),
    'skill-check': ('search@130,0 user@380,0 shield@630,0*', '0>1 1=2'),
    'skill-tests': ('list@76,0 x@228,0 search@380,0 user@532,0 shield@684,0*', '0>1 1>2 2>3 3=4'),
    'trace': ('ai@80,2 eye@260,0r* pause@260,1r lock@260,2r shield@260,3r clock@260,4r', '0=1 0>2 0>3 0>4 0>5'),
    'control': ('ai@95,0 search@285,0 redo@475,0 user@665,0* clock@285,1 x@475,1-', '0>1 1>2 2=3 2>5'),
    'mcp-flow': ('link@76,0 key@228,0 search@380,0 doc@532,0 shield@684,0 web@76,1 ask@228,1 shield@380,1 receipt@532,1 check@684,1* x@228,2-',
                 '0>1 1>2 2>3 3>4 4v>5 5>6 6=7:0 7>8 8=9 6>10:1'),
    'mcp-save': ('lock@130,0 shield@380,0 receipt@630,0*', '0>1 1=2'),
    'mcp-test': ('doc@110,0 doc@110,1 check@380,0.5* lock@640,0 list@640,1', '0>2 1>2 2>3 2>4'),
    'mcp-live': ('server@130,0 check@380,0* doc@130,1 tag@380,1 merge@630,1', '0=1 2>3 3>4'),
    'undo-flow': ('x@62,0 list@189,0 ask@316,0 docs@443,0 ask@570,0 check@697,0* redo@443,1-', '0>1 1>2 2=3:0 3>4 4=5:0 2d>6:1 4d>6:1'),
    'records': ('ai@150,0 db@150,1 folder@150,2 ai@430,1 server@650,1*', '0>3 1>3 2>3 3=4'),
    'undo-tests': pairs(('x', 'check*'), ('pause', 'check*'), ('clock', 'check*'), ('user', 'check*')),
    'undo-result': ('list@95,0 search@285,0 db@475,0 check@665,0* docs@30,1r server@405,1r', '0>1 1>2 2=3'),
    'undo-limits': ('eye@30,0r db@405,0r redo@30,1r server@405,1r', ''),
    'pdf-trials': ('doc@110,0 check@380,0* x@640,0- search@110,1 check@380,1* x@640,1-', '0=1 1>2 3=4 4>5'),
    'pdf-flow': ('doc@60,1 route@190,1 doc@320,0 table@320,1 image@320,2 docs@450,1 ask@575,1 check@700,1* x@700,2-',
                 '0>1 1>2 1>3 1>4 2>5 3>5 4>5 5>6 6=7:0 6>8:1'),
    'ingest-flow': ('doc@62,0 queue@189,0 workers@316,0 lock@443,0 search@570,0 check@697,0* ai@316,1 server@443,1', '0>1 1>2 2>3 3>4 4=5 6>7 7>4'),
    'ingest-tests': pairs(('workers', 'x'), ('server', 'x'), ('route', 'check*'), ('queue', 'check*'), ('db', 'check*')),
    'loop-flow': ('user@62,0 docs@189,0 ai@316,0 search@443,0 ask@570,0 check@697,0* redo@570,1- merge@697,1', '0>1 1>2 2>3 3>4 4=5:0 4>6:1 6u>3 5>7'),
    'loop-claims': pairs(('clock', 'search*'), ('list', 'redo*')),
    'loop-result': ('docs@130,0 search@380,0 check@630,0* list@130,1 search@380,1 redo@630,1*', '0>1 1=2 3>4 4=5'),
    'loop-role': ('user@130,0* ai@380,0 merge@630,0 tag@30,1r server@405,1r', '0=1 1>2'),
    'drug-flow': ('doc@76,1 list@228,1 link@380,0 merge@380,1* ai@532,1 docs@684,1 server@380,2-', '0>1 1>2 1=3 3=4 4=5 2>5 3.6'),
    'drug-steps': ('db@95,0 workers@285,0 merge@475,0 search@665,0*', '0>1 1>2 2=3'),
    'drug-result': ('merge@130,0* list@380,0 search@630,0', '0>1 1>2'),
    'profile-flow': ('user@110,0 search@380,0 check@650,0* lock@110,1 server@380,1* ai@110,2- x@380,2-', '0>1 1>2 3=4 4=2 5.6'),
    'profile-stack': ('server@130,0 route@380,0 db@630,0* x@630,1-', '0>1 1=2 1.3'),
}


def text_width(text, size):
    return size * sum(.95 if ord(ch) > 0x2e7f else .3 if ch in " .,:;|'il()[]/" else .68 if ch.isupper() or ch in '%→×+−' else .6 for ch in text)


def wrap(text, width, size):
    lines = []
    for part in text.split('\n') if text else []:
        line = ''
        for word in part.split(' '):
            if line and text_width(f'{line} {word}', size) > width:
                lines.append(line)
                line = word
            else:
                line = f'{line} {word}'.strip()
        lines.append(line)
    return lines


def text(x, y, value, size=14, fill=INK, bold=False, anchor='start'):
    weight = ' font-weight="700"' if bold else ''
    return f'<text x="{x:g}" y="{y:g}" font-size="{size}" fill="{fill}" text-anchor="{anchor}"{weight}>{escape(value)}</text>'


def line(points, color=INK, width=1.6, dash=False, arrow=False):
    points = ' '.join(f'{x:g},{y:g}' for x, y in points)
    return (f'<polyline points="{points}" fill="none" stroke="{color}" stroke-width="{width}"' + (' stroke-dasharray="5 4"' if dash else '')
            + (f' marker-end="url(#{"arrow-blue" if color == BLUE else "arrow"})"' if arrow else '') + '/>')


def icon(name, x, y, color=INK):
    return f'<g transform="translate({x:g},{y:g})" fill="#fff" stroke="{color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">{ICONS[name]}</g>'


def svg(height, title, *parts):
    markers = ''.join(f'<marker id="{name}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 1L9 5L0 9z" fill="{color}"/></marker>' for name, color in (('arrow', INK), ('arrow-blue', BLUE)))
    return f'<div class="figure-scroll" tabindex="0" role="region" aria-label="{escape(title)}"><svg viewBox="0 0 760 {height:g}"><defs>{markers}</defs>{"".join(parts)}</svg></div>'


def graph(panel):
    nodes, links = LAYOUTS[panel['layout']]
    nodes = [re.fullmatch(r'([a-z]+)@(\d+),([\d.]+)(r?)([*-]?)', n).groups() for n in nodes.split()]
    nodes = [(name, int(x), float(row), bool(side), {'*': BLUE, '-': GRAY}.get(tone, INK)) for name, x, row, side, tone in nodes]
    if len(nodes) != len(panel['items']):
        raise ValueError(f'{panel["layout"]}: {len(nodes)} nodes, {len(panel["items"])} items')
    blocks = []
    for name, x, row, side, color in nodes:
        near = [abs(x - other[1]) for other in nodes if other[1] != x and abs(other[2] - row) < 1]
        right = [other[1] for other in nodes if other[2] == row and other[1] > x]
        width = min(right, default=770) - x - 104 if side else min([230, 2 * x, 2 * (760 - x)] + [d - 14 for d in near])
        title, body = panel['items'][len(blocks)]
        blocks.append((wrap(title, width, 14.5), wrap(body, width, 13)))
    size = lambda block: len(block[0]) * 19 + len(block[1]) * 17
    tops, top = {}, 8
    for row in sorted({int(n[2]) for n in nodes}):
        own = [(n, b) for n, b in zip(nodes, blocks) if n[2] == row]
        tops[row] = top
        # 갈래가 글을 오른쪽에 두면 시작 노드의 글은 왼쪽 빈 곳으로 내려가므로 행 높이에 넣지 않는다.
        side = [max(52, size(b)) + 18 for n, b in own if n[3]]
        top += max(side or [64 + size(b) + 24 for _, b in own] or [0]) + (22 if re.search(rf'(?<!\d)({"|".join(str(i) for i, n in enumerate(nodes) if n[2] == row)})v\S*:', links) else 0)
    # 반 칸(0.5) 노드는 두 행의 가운데에 놓는다.
    centers = []
    for (_, _, row, side, _), block in zip(nodes, blocks):
        own = [size(b) for n, b in zip(nodes, blocks) if n[2] == row and n[3]]
        centers.append(tops[int(row)] + max(52, *own) / 2 if side else (tops[int(row)] + tops[int(row) + 1]) / 2 + 28 if row % 1 else tops[row] + (max(52, *own) / 2 if own else 28))
    marks, parts = [], []
    for (name, x, _, side, color), block, y in zip(nodes, blocks, centers):
        marks.append(icon(name, x, y, color))
        tx, ty, anchor = (x + 38, y - size(block) / 2 + 14, 'start') if side else (x, y + 47, 'middle')
        for value in block[0]:
            marks.append(text(tx, ty, value, 14.5, BLUE if color == BLUE else INK, True, anchor))
            ty += 19
        for value in block[1]:
            marks.append(text(tx, ty - 1, value, 13, GRAY, False, anchor))
            ty += 17
    half = lambda i: 38 if nodes[i][0] == 'ask' else 31
    # 글이 오른쪽에 있는 노드에서 나가는 선은 같은 열에서 가장 긴 글이 끝난 곳에 맞춰 시작한다.
    out = lambda i: 46 + max(text_width(v, z) for n, b in zip(nodes, blocks) if n[3] and n[1] == nodes[i][1] for lines_, z in zip(b, (15.5, 13.5)) for v in lines_) if nodes[i][3] else half(i)
    below = lambda i: centers[i] + (35 if nodes[i][3] else 37 + size(blocks[i]))
    for link in links.split():
        a, way, style, b, label = re.fullmatch(r'(\d+)([vdu]?)([>=.])(\d+)(?::(\d+))?', link).groups()
        a, b = int(a), int(b)
        (x1, y1), (x2, y2) = (nodes[a][1], centers[a]), (nodes[b][1], centers[b])
        toward = 1 if x2 > x1 else -1
        rows = sorted((nodes[a][2], nodes[b][2]))
        gutter = x2 - min([x2 - n[1] for n in nodes if n[1] < x2 and rows[0] <= n[2] <= rows[1]], default=80) / 2
        if nodes[b][3] and x2 - x1 > 100:
            gutter = x2 - 70
        if way == 'v':
            mid = y2 - 44
            points, at = [(x1, below(a)), (x1, mid), (x2, mid), (x2, y2 - 30)], ((x1 + x2) / 2, mid - 7, 'middle')
        elif way == 'd':
            points, at = [(x1, below(a)), (x1, y2), (x2 - toward * half(b), y2)], (x1 + toward * 10, y2 - 10, 'start' if toward > 0 else 'end')
        elif way == 'u':
            points, at = [(x1 + toward * half(a), y1), (x2, y1), (x2, below(b))], (x2, y1 - 8, 'middle')
        elif x1 == x2:
            points, at = [(x1, below(a)), (x1, y2 - 30)], (x1 + 10, (below(a) + y2 - 30) / 2 + 5, 'start')
        elif y1 == y2:
            points, at = [(x1 + toward * out(a), y1), (x2 - toward * half(b), y2)], ((x1 + half(a) + x2 - half(b)) / 2, y1 - 9, 'middle')
        else:
            points, at = [(x1 + out(a), y1), (gutter, y1), (gutter, y2), (x2 - half(b), y2)], (gutter - 6, y2 + 5, 'end')
        color = BLUE if style == '=' else INK
        parts.insert(len(parts) if style == '=' else 0, line(points, color, 2 if style == '=' else 1.6, style == '.', True))
        if label:
            parts.append(text(at[0], at[1], panel['labels'][int(label)], 13, color if style == '=' else GRAY, style == '=', at[2]))
    return svg(top - 6, panel.get('title', ''), *parts, *marks)


def amount(value):
    """표시 문구에서 막대 길이로 쓸 값을 읽는다. 215/300은 비율, 범위(0.19~0.35)는 큰 쪽이다."""
    numbers = r'\d[\d,]*(?:\.\d+)?'
    if not (found := re.search(rf'({numbers})(?:\s*([~–/])\s*({numbers}))?\s*(GB)?', value)):
        return None
    first, mark, second = float(found[1].replace(',', '')), found[2], found[3] and float(found[3].replace(',', ''))
    return (100 * first / second if mark == '/' else second if mark else first) * (1000 if found[4] else 1)


def bar(value, top, tone):
    size = amount(value)
    fill = f'<i style="width:{100 * size / top:.1f}%"></i>' if size is not None else ''
    return f'<div class="bar {tone}"><span>{fill}</span><b>{escape(value)}</b></div>'


def bars(panel):
    """지표마다 전후를 나란히 놓는다. 단위가 달라 길이는 같은 지표 안에서만 비교한다."""
    series = panel['columns'][1:]
    tones = ['pale', 'light', 'on'][-len(series):]
    if panel.get('selected') == 0:
        tones.reverse()
    legend = ''.join(f'<span class="{tone}">{escape(name)}</span>' for name, tone in zip(series, tones))
    rows = ''
    for label, *values in panel['rows']:
        top = max(amount(v) or 0 for v in values)
        rows += f'<div class="bar-row"><span>{escape(label)}</span><div>{"".join(bar(v, top, tone) for v, tone in zip(values, tones))}</div></div>'
    return f'<div class="bars"><div class="bar-legend">{legend}</div>{rows}</div>'


def rank(panel):
    """한 가지 값을 항목끼리 비교한다. 나머지 열은 막대 아래에 이름과 함께 적는다."""
    _, unit, *extra = panel['columns']
    top = max(amount(row[1]) or 0 for row in panel['rows'])
    rows = ''
    for i, (label, value, *more) in enumerate(panel['rows']):
        tone = 'on' if i == panel.get('selected') else 'light'
        notes = ''.join(f'<small>{escape(name)}: {escape(v)}</small>' for name, v in zip(extra, more))
        rows += f'<div class="bar-row"><span>{escape(label)}</span><div>{bar(value, top, tone)}{notes}</div></div>'
    return f'<div class="bars"><div class="bar-legend">{escape(unit)}</div>{rows}</div>'


def trend(panel):
    """rows는 [가로축, 세로축 값, 함께 볼 값]. 가로 간격은 실제 값에 비례한다."""
    name, unit, other = panel['columns']
    keys, values = [[amount(row[i]) for row in panel['rows']] for i in (0, 1)]
    low, high = min(values), max(values)
    px = lambda v: 165 + 545 * (v - keys[0]) / (keys[-1] - keys[0])
    py = lambda v: 58 + 100 * (high - v) / (high - low)
    parts = [text(0, 16, unit, 13, GRAY), line([(110, 182), (750, 182)], LINE), text(0, 207, name, 13, GRAY), text(0, 235, other, 13, GRAY),
             line([(px(k), py(v)) for k, v in zip(keys, values)], BLUE, 2.2)]
    for i, (key, value, more) in enumerate(panel['rows']):
        on = i == panel['selected']
        x, y, color = px(keys[i]), py(values[i]), BLUE if on else INK
        parts += [f'<circle cx="{x:g}" cy="{y:g}" r="{8 if on else 5}" fill="{BLUE if on else "#fff"}" stroke="{BLUE}" stroke-width="2"/>',
                  text(x, y - 15, value, 17 if on else 14, color, on, 'middle'), text(x, 207, key, 15, color, on, 'middle'), text(x, 235, more, 14, BLUE if on else GRAY, on, 'middle')]
    return svg(244, panel['title'], *parts)


def batches(panel):
    """첫 행의 호출 횟수를 묶음 크기로 보여준다. 나머지 행은 값만 적는다."""
    (label, *calls), *rest = panel['rows']
    count = max(1, round(10 * amount(calls[1]) / amount(calls[0])))
    body = ''.join(f'<p>{escape(name)} <b>{escape(value)}</b></p><div class="batch {tone}">{"<i></i>" * n}</div>'
                   for name, value, tone, n in ((f'{panel["columns"][1]}: {label}', calls[0], 'pale', 10), (f'{panel["columns"][2]}: {label}', calls[1], 'on', count)))
    return f'<div class="batches">{body}{"".join(f"<small>{escape(a)} {escape(b)} → <b>{escape(d)}</b></small>" for a, b, d in rest)}</div>'


def lines(x, y, value, width, size=13, fill=GRAY, bold=False, anchor='start'):
    return ''.join(text(x, y + i * (size + 4), v, size, fill, bold, anchor) for i, v in enumerate(wrap(value, width, size)))


def evidence(panel):
    """Top-8 밖에 있던 정답 근거가 Jev를 거쳐 답변으로 가는 흐름."""
    (pool, how), (cut, _), (answer, _), (jev, limit), (enough, _), (yes, cited), (no, _) = panel['items']
    chosen, found, missing = panel['labels']
    rows = ''.join(f'<rect x="1" y="{54 + i * 19}" width="120" height="13" fill="{PALE if i < 7 else "#fff"}" stroke="{BLUE if i == 8 else SKY if i < 7 else LINE}" stroke-width="{2.2 if i == 8 else 1.4}"/>' for i in range(10))
    return svg(272, panel.get('title', ''), text(0, 18, pool, 15, INK, True), text(0, 38, how, 13, GRAY), rows, line([(0, 184), (134, 184)], dash=True),
               text(140, 190, cut, 13), lines(140, 217, answer, 90, 14, BLUE, True),
               line([(130, 79.5), (256, 79.5), (256, 142)], LINE), line([(150 + max(text_width(v, 14) for v in wrap(answer, 90, 14)), 212.5), (256, 212.5), (256, 142), (300, 142)], BLUE, 2, arrow=True),
               f'<circle cx="342" cy="142" r="38" fill="#fff" stroke="{INK}" stroke-width="2.2"/>', text(342, 148, jev, 19, INK, True, 'middle'), lines(342, 204, limit, 120, anchor='middle'),
               line([(384, 142), (466, 142)], arrow=True), lines(425, 130, chosen, 90, anchor='middle'), icon('ask', 504, 142), lines(548, 147, enough, 110, 14, INK, True),
               line([(504, 108), (504, 50), (620, 50)], BLUE, 2, arrow=True), text(516, 40, found, 13, BLUE, True), icon('doc', 648, 50, BLUE), text(680, 48, yes, 15, BLUE, True), lines(680, 67, cited, 78),
               line([(504, 176), (504, 232), (620, 232)], arrow=True), text(516, 252, missing, 13, GRAY), icon('x', 650, 232, GRAY), lines(682, 237, no, 78, 14, INK, True))


def undo(panel):
    """작업은 왼쪽에서 오른쪽으로 쌓이고, 복구는 파란 선을 따라 거꾸로 간다."""
    start, *steps, cancel, wait, back = panel['items']
    parts = [line([(596, 68), (596, 157), (25, 157), (25, 72)], BLUE, 2.2, arrow=True), lines(0, 44, start[0], 62, 15, INK, True), line([(66, 39), (112, 39)], arrow=True)]
    for i, (title, _) in enumerate(steps):
        x = 150 + i * 112
        parts += [icon('doc' if i else 'folder', x, 39), lines(x, 88, title, 104, 14, INK, True, 'middle'), line([(x + 28, 39), (x + 82, 39)], arrow=True),
                  line([(x, 114), (x, 142)], dash=True), f'<circle cx="{x}" cy="157" r="13" fill="#fff" stroke="{BLUE}" stroke-width="2"/>', text(x, 162, str(len(steps) - i), 14, BLUE, True, 'middle')]
    parts.append(icon('x', 596, 39))
    y = 24
    for title, body in (cancel, wait, back):
        color = BLUE if title == back[0] else INK
        for value, size, fill, bold in ((title, 14, color, True), (body, 13, GRAY, False)):
            parts.append(lines(632, y, value, 126, size, fill, bold))
            y += len(wrap(value, 126, size)) * (size + 4)
        y += 8
    return svg(max(186, y), panel['title'], *parts)


def shots(panel):
    """실제 화면 캡처. across면 나란히, 아니면 위에서 아래로 놓는다."""
    items = ''.join(f'<figure><figcaption>{escape(s["caption"])}</figcaption><img src="{escape(s["src"])}" alt="{escape(s["alt"])}" width="{s["width"]}" height="{s["height"]}"></figure>' for s in panel['shots'])
    return f'<div class="shots{" across" if panel.get("across") else ""}">{items}</div>'


KINDS = {'shots': shots, 'graph': graph, 'bars': bars, 'rank': rank, 'trend': trend, 'batches': batches, 'evidence': evidence, 'undo': undo}
WIDE = {'shots', 'graph', 'trend', 'evidence', 'undo'}


def figure(panel):
    return KINDS[panel['kind']](panel)


if __name__ == '__main__':
    assert amount('215/300') == 100 * 215 / 300 and amount('$0.19~0.35') == .35 and amount('약 1GB') == 1000
    assert amount('71.7% (215/300)') == 71.7 and amount('1,401.0MiB (약 4배)') == 1401 and amount('—') is None
    assert wrap('가나 다라', 20, 10) == ['가나', '다라']
