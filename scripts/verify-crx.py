#!/usr/bin/env python3
"""Parse and verify a developer-signed CRX3 with no private key required."""
import hashlib
from io import BytesIO
import json
from pathlib import Path
import struct,sys
from zipfile import ZipFile
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding,rsa

def fields(raw):
    def read_varint(pos):
        n=s=0
        while pos<len(raw) and s<64:
            b=raw[pos];pos+=1;n|=(b&127)<<s
            if b<128:return n,pos
            s+=7
        raise ValueError('invalid varint')
    pos=0;out={}
    while pos<len(raw):
        key,pos=read_varint(pos)
        if key&7!=2:raise ValueError('unsupported wire type')
        length,pos=read_varint(pos)
        if length>len(raw)-pos:raise ValueError('truncated field')
        out.setdefault(key>>3,[]).append(raw[pos:pos+length]);pos+=length
    return out

def verify(path):
    raw=path.read_bytes()
    if raw[:4]!=b'Cr24':raise ValueError('bad magic')
    version,hlen=struct.unpack_from('<II',raw,4)
    if version!=3 or hlen<1 or hlen>len(raw)-12:raise ValueError('bad CRX3 header')
    header=fields(raw[12:12+hlen])
    archive=raw[12+hlen:]
    signed,=header[10000]
    crx_id,=fields(signed)[1]
    if len(crx_id)!=16:raise ValueError('bad ID')
    good=False
    for encoded in header[2]:
        proof=fields(encoded);pub,=proof[1];signature,=proof[2]
        key=serialization.load_der_public_key(pub)
        if not isinstance(key,rsa.RSAPublicKey):raise ValueError('not RSA')
        key.verify(signature,b'CRX3 SignedData\x00'+struct.pack('<I',len(signed))+signed+archive,padding.PKCS1v15(),hashes.SHA256())
        good|=hashlib.sha256(pub).digest()[:16]==crx_id
    if not good:raise ValueError('developer key proof missing')
    with ZipFile(BytesIO(archive)) as z:
        if z.testzip():raise ValueError('bad payload ZIP')
        manifest=json.loads(z.read('manifest.json'))
        if any(n.lower().endswith(('.pem','.key','.pfx','.p12')) for n in z.namelist()):raise ValueError('private key in payload')
        print('Manifest:',manifest['name'],manifest['version'],'files:',len(z.namelist()))
    print('CRX3 developer signature: valid')
    print('Extension ID:',''.join(chr(97+int(c,16)) for c in crx_id.hex()))
    print('SHA-256:',hashlib.sha256(raw).hexdigest())
    return archive

if __name__=='__main__':verify(Path(sys.argv[1]))
