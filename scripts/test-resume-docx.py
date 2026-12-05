"""Compare editable Word content with the source used for PDF generation."""
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
compact = lambda text: re.sub(r'\s+', '', text)
for lang in ('ko', 'en'):
    directory = Path('site/en' if lang == 'en' else 'site')
    suffix = '-en' if lang == 'en' else ''
    with zipfile.ZipFile(directory / 'resume.docx') as archive:
        root = ET.fromstring(archive.read('word/document.xml'))
        actual = ''.join(n.text or '' for n in root.findall('.//w:t', ns))
        expected = ''.join(json.loads(Path(f'artifacts/resume-docx-source{suffix}.json').read_text()))
        assert compact(actual) == compact(expected), 'DOCX text differs from PDF source'
        assert len(root.findall(".//w:sectPr", ns)) == 1
        content = json.loads(Path('content.en.json' if lang == 'en' else 'content.json').read_text())
        assert compact(' '.join(content['resume']['tagline']) + content['resume']['about'][0]) in compact(actual), 'Resume must introduce the claim before its evidence'
        breaks = sum(text.count('\n') for group in content['resume']['groups'] for case in group['cases'] for _, text in case['rows'])
        breaks += sum(item['desc'].count('\n') for item in content['resume']['highlights'])
        assert len(root.findall('.//w:br', ns)) == breaks, 'DOCX must preserve editor line breaks'
        assert not root.findall('.//w:drawing', ns), 'The case-style resume has no images'
        rels = ET.fromstring(archive.read('word/_rels/document.xml.rels'))
        links = [r.attrib['Target'] for r in rels if r.attrib.get('TargetMode') == 'External']
        assert links and all(url.startswith(('https://', 'mailto:')) for url in links)
        settings = ET.fromstring(archive.read('word/settings.xml'))
        assert settings.find('w:documentProtection', ns) is None
        if lang == 'en':
            assert not re.search('[가-힣]', actual), 'Untranslated English DOCX text'
            assert any('github.io/en/portfolio/' in url for url in links)
print('PASS: KO/EN DOCX text parity with the resume page, 1 flowing section, links and no editing lock')
