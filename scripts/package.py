#!/usr/bin/env python3
"""Build a developer-signed CRX3 and a private store-submission ZIP.
The signing key must be supplied explicitly and must remain outside the source tree.
See Chromium's CRX3 format specification: components/crx_file/crx3.proto.
"""
import argparse
import hashlib
from io import BytesIO
import json
from pathlib import Path
import struct
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa, padding

ROOT=Path(__file__).resolve().parent.parent
CONTEXT=b'CRX3 SignedData\x00'

def varint(value):
    if value<0: raise ValueError('negative protobuf varint')
    result=bytearray()
    while value>127:
        result.append((value & 127)|128)
        value >>= 7
    result.append(value)
    return bytes(result)

def field(number,data):
    return varint((number<<3)|2)+varint(len(data))+data

def payload():
    extension=ROOT/'extension'
    out=BytesIO()
    with ZipFile(out,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
        for path in sorted(extension.rglob('*')):
            if not path.is_file(): continue
            name=path.relative_to(extension).as_posix()
            if path.suffix.lower() in {'.pem','.key','.pfx','.p12'}: raise ValueError('private key in extension')
            info=ZipInfo(name,date_time=(1980,1,1,0,0,0))
            info.compress_type=ZIP_DEFLATED
            info.external_attr=0o100644<<16
            z.writestr(info,path.read_bytes())
    return out.getvalue()

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--key',type=Path,required=True,help='Private RSA PEM key outside this source tree')
    opts=p.parse_args()
    key_path=opts.key.resolve()
    if key_path.is_relative_to(ROOT): raise ValueError('Keep the signing key outside the source directory.')
    key=serialization.load_pem_private_key(key_path.read_bytes(),password=None)
    if not isinstance(key,rsa.RSAPrivateKey) or key.key_size<2048: raise ValueError('Expected RSA private key of 2048 bits or greater.')
    pub=key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
    crx_id=hashlib.sha256(pub).digest()[:16]
    signed=field(1,crx_id)
    archive=payload()
    data=CONTEXT+struct.pack('<I',len(signed))+signed+archive
    signature=key.sign(data,padding.PKCS1v15(),hashes.SHA256())
    proof=field(1,pub)+field(2,signature)
    header=field(2,proof)+field(10000,signed)
    if any(t in header for t in (b'PK\x05\x06',b'PK\x06\x07',b'PK\x06\x06')):
        raise ValueError('CRX header contains a ZIP end record token')
    crx=b'Cr24'+struct.pack('<II',3,len(header))+header+archive
    version=json.loads((ROOT/'extension/manifest.json').read_text())['version']
    out=ROOT/'dist';out.mkdir(exist_ok=True)
    crx_path=out/f'Drift-v{version}.crx';crx_path.write_bytes(crx)
    store=out/f'Drift-v{version}-store-submission.zip';store.write_bytes(archive)
    digest=hashlib.sha256(crx).hexdigest()
    (out/'SHA256SUMS.txt').write_text(f'{digest}  {crx_path.name}\n')
    ext_id=''.join(chr(97+int(c,16)) for c in crx_id.hex())
    print('CRX:',crx_path.name,'SHA-256:',digest,'Extension ID:',ext_id)
    print('Internal store submission package:',store.name)
if __name__=='__main__':main()
