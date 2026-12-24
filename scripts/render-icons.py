#!/usr/bin/env python3
"""Resize original transparent Drift logo into Chromium icon sizes. Requires Pillow."""
from pathlib import Path
from PIL import Image
import math
root=Path(__file__).resolve().parent.parent
source=Image.open(root/'branding/drift-logo.png').convert('RGBA')
art=source.crop(source.getbbox())
canvas_size=math.ceil(max(art.size)/0.94)
canvas=Image.new('RGBA',(canvas_size,canvas_size),(0,0,0,0))
canvas.paste(art,((canvas.width-art.width)//2,(canvas.height-art.height)//2))
output=root/'extension/icons'
output.mkdir(exist_ok=True)
for size in (16,32,48):
    canvas.resize((size,size),Image.Resampling.LANCZOS).save(output/f'{size}.png')
# Store icon: 96px artwork centered on a transparent 128px canvas.
store=Image.new('RGBA',(128,128),(0,0,0,0))
art.thumbnail((96,96),Image.Resampling.LANCZOS)
store.paste(art,((128-art.width)//2,(128-art.height)//2))
store.save(output/'128.png')
