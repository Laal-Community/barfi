# python3 flag.py model.glb [sps] [out.json] -> table + list of clips that need the fix (same rule fixarms2 enforces, with 1 cm slack)
import sys,json; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import clearance as hm2
o=hm2.measure(sys.argv[1],None,float(sys.argv[2]) if len(sys.argv)>2 else 15,thr=0.02)
bad={}
for c,v in o.items():
    if c=='_rest': continue
    w={}
    for k,m in v.items():
        lim=0.0 if 'UpArm' in k else 0.02
        if m['front_min']<lim-0.01 or m['min']<-0.055: w[k]=(m['min'],m['front_min'],m['t_front_min'])
    if w: bad[c]=w
for c,w in bad.items(): print(c,w)
print('FLAGGED',len(bad),','.join(bad))
if len(sys.argv)>3: json.dump({'table':o,'flagged':bad},open(sys.argv[3],'w'),indent=0)
