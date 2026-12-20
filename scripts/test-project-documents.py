"""Check the exported common documents carry all four projects in reading order."""
import json
from pathlib import Path

# PDF inspection is optional locally; the HTML/Word/browser checks run in CI.
import fitz

for lang in ('ko', 'en'):
    base = Path('site/en' if lang == 'en' else 'site')
    data = json.loads(Path('content.en.json' if lang == 'en' else 'content.json').read_text())
    assert [p['name'] for p in data['projects']] == ['Fruition', 'Pilltip', 'Shopping', 'Attendance']
    assert [g['id'] for g in data['resume']['groups']] == ['fruition', 'pilltip', 'shopping', 'attendance']
    assert data['home']['coreCases']['items'][0]['href'] == 'portfolio/fruition-jev-evidence.html'
    for name in ('resume', 'portfolio', 'portfolio-detailed'):
        doc = fitz.open(base / (name + '.pdf'))
        text = ''.join(page.get_text() for page in doc)
        assert ('쇼핑몰' if lang == 'ko' else 'Shopping') in text
        assert ('근태' if lang == 'ko' else 'Attendance') in text
        assert 'Software Developer' in text
        assert any(page.get_links() for page in doc)
        for page in doc:
            for block in page.get_text('blocks'):
                assert block[0] >= -1 and block[1] >= -1 and block[2] <= page.rect.width + 1 and block[3] <= page.rect.height + 1, (lang, name, page.number, block[:4])
        if name != 'resume':
            label = f'({len(doc)} pages)' if lang == 'en' else f'({len(doc)}쪽)'
            assert label not in (base / 'portfolio.html').read_text()
        print(f'{lang} {name}: {len(doc)} pages')
print('PASS: PDF project content, links, text bounds, download labels, newest-first ordering, Fruition-first core cases')
