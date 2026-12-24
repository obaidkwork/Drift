#!/usr/bin/env python3
"""Build Drift's installation ZIP. No dependencies or network required."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json

root=Path(__file__).resolve().parent.parent
version=json.loads((root/'extension/manifest.json').read_text())['version']
out=root/'dist'
out.mkdir(exist_ok=True)
target=out/f'Drift-v{version}.zip'
with ZipFile(target,'w',ZIP_DEFLATED) as archive:
    for file in sorted((root/'extension').rglob('*')):
        if file.is_file():
            archive.write(file,Path('Drift')/file.relative_to(root/'extension'))
    for file in sorted((root/'qa').rglob('*')):
        if file.is_file():
            archive.write(file,Path('QA')/file.relative_to(root/'qa'))
    for file in sorted((root/'tests').glob('*.test.cjs')):
        archive.write(file,Path('QA/tests')/file.name)
    for file in sorted((root/'branding').glob('drift-logo.*')):
        archive.write(file,Path('branding')/file.name)
    archive.write(root/'README.md','README.md')
with ZipFile(target) as archive:
    if archive.testzip():
        raise RuntimeError('ZIP integrity failed')
checksum=hashlib.sha256(target.read_bytes()).hexdigest()
(out/'SHA256SUMS.txt').write_text(f'{checksum}  {target.name}\n')
print(target.name,checksum)
