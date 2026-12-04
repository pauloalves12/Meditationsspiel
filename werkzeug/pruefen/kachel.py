import sys
from PIL import Image
import os
d=os.path.dirname(os.path.abspath(__file__))+'/'
name=sys.argv[1]; n=int(sys.argv[2])
for i in range(n):
    ims=[Image.open(d+f'{name}-{i}-{k}.png') for k in range(4)]
    out=Image.new('RGB',(480*4,480))
    for k,im in enumerate(ims): out.paste(im,(480*k,0))
    out.save(d+f'{name}-{i}.png')
