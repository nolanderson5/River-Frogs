import subprocess,re
# source.js is the readable code; widget.js is the same, squeezed to stay under 64 KB. The most used painter names get 2 letters.
s=open('source.js').read()
for a,b in(('shape','S_'),('halo','H_'),('say','Y_')):
    assert not re.search(r'\b'+b+r'\b',s); s=re.sub(r'(?<![.\w])'+a+r'(?=\(| =)',b,s)
r=subprocess.run(['esbuild','--minify','--line-limit=400','--charset=utf8'],input=s,capture_output=True,text=True)
o=re.sub(r'\bconst(?=[ \[{])','let',r.stdout)
n=re.sub(r'(?<![.\w])Math\.','M_.',o);o='let M_=Math;'+n
print(r.stderr[:500]);open('widget.js','w').write(o);print(len(o.encode()))
