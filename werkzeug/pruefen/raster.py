# Legt Bilder zu einem Raster zusammen. usage: python3 raster.py <ziel.png> <spalten> bild1.png bild2.png ...
import sys
from PIL import Image
ziel, spalten, bilder = sys.argv[1], int(sys.argv[2]), [Image.open(b).convert('RGB') for b in sys.argv[3:]]
w, h = bilder[0].size
zeilen = (len(bilder) + spalten - 1) // spalten
out = Image.new('RGB', (w * spalten, h * zeilen))
for i, b in enumerate(bilder):
    out.paste(b.resize((w, h)), ((i % spalten) * w, (i // spalten) * h))
out.save(ziel)
