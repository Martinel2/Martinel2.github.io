"""Optional text removes its heading, without removing adjacent visuals or fields."""
import copy
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import build
build.DATA = json.loads(Path('content.json').read_text())
build.LANG = 'ko'
case = copy.deepcopy(next(c for c in build.DATA['cases'] if c['id'] == 'shopping-state'))
for value in ('', ' \n\t '):
    case.update(tradeoff=value, expected=value, next=value, source=value)
    case['designSteps'][0]['problem'] = value
    html = build.case_html(case, 1, fold_steps=False)
    for absent in ('class="limits"', 'class="case-expected"', 'class="next"', 'class="source"'):
        assert absent not in html, absent
    assert build.step_field(value, '문제 상황', [], 'problem') == ''
    assert '<p data-field="judgment">' in html
    assert '<figure class="diagram">' in html
case['tradeoff'] = '  본문이 있습니다.  '
assert '결과의 범위와 트레이드오프' in build.case_html(case, 1)
def check(value, key=''):
    if isinstance(value, dict):
        for k, v in value.items(): check(v, k)
    elif isinstance(value, list):
        for v in value: check(v, key)
    elif isinstance(value, str) and key not in ('url', 'href', 'src', 'id'):
        assert '에이전트' not in value, value
check(build.DATA)
print('PASS: empty/whitespace sections omit headings, other fields and visuals remain, Agent display spelling')
