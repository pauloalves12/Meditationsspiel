"""Macht aus dist-single/index.html die Fassung für das veröffentlichte Artifact.

Vorher `npm run build:single` ausführen. Das Ergebnis liegt in dist-single/artifact.html:
ohne doctype, html, head und body, mit dem Titel an erster Stelle.
"""
import os, re

wurzel = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(wurzel, 'dist-single', 'index.html'), encoding='utf8').read()
style = re.search(r'<style[^>]*>(.*?)</style>', s, re.S).group(1)
script = re.search(r'<script type="module"[^>]*>(.*?)</script>', s, re.S).group(1)
body = re.sub(r'<script.*?</script>', '', re.search(r'<body>(.*?)</body>', s, re.S).group(1), flags=re.S)
ziel = os.path.join(wurzel, 'dist-single', 'artifact.html')
open(ziel, 'w', encoding='utf8').write(
    '<title>Der stille Weg</title>\n<style>' + style + '</style>\n' + body
    + '\n<script type="module">' + script + '</script>\n')
print(ziel, os.path.getsize(ziel))
