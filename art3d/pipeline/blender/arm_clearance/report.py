import json
for n in ('zaid','saad','gulnaz','aida','barfi'):
    a=json.load(open(f'{n}_b30.json'))['table']; b=json.load(open(f'{n}_a30.json'))['table']
    print(f'== {n}')
    for c in a:
        if c=='_rest': continue
        f=lambda t,k:min(t[c][s]['front_min'] for s in t[c] if k in s); o=lambda t:min(t[c][s]['min'] for s in t[c])
        ch=abs(o(a)-o(b))+abs(f(a,'Hand')-f(b,'Hand'))+abs(f(a,'ForeArm')-f(b,'ForeArm'))+abs(f(a,'UpArm')-f(b,'UpArm'))>1e-4
        if ch or c.startswith(('clap','cheer','celebrate')):
            F=lambda v: ' n/a ' if v>8 else f'{v*100:+5.1f}'
            print(f'  {c:12s} {"FIXED" if ch else "ok   "} hand/forearm in front of chest {F(min(f(a,"Hand"),f(a,"ForeArm")))} -> {F(min(f(b,"Hand"),f(b,"ForeArm")))} cm | upper arm front {F(f(a,"UpArm"))} -> {F(f(b,"UpArm"))} | deepest anywhere {F(o(a))} -> {F(o(b))}')
