# python3 merge.py base.glb out.glb part1.glb part2.glb ...  : copy the Arm/ForeArm rotation keyframes of each part's fixed clips into base
import sys,json; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from glb import *
js,bn=load(sys.argv[1]); names={i:n['name'].split(':')[-1] for i,n in enumerate(js['nodes'])}
for p in sys.argv[3:]:
    pj,pb=load(p); log=json.load(open(p+'.fixlog.json'))
    for a,pa in zip(js['animations'],pj['animations']):
        if a['name'] not in log or not log[a['name']]: continue
        for ch in a['channels']:
            if ch['target']['path']=='rotation' and names[ch['target']['node']] in ('LeftArm','RightArm','LeftForeArm','RightForeArm'):
                acc_=js['accessors'][a['samplers'][ch['sampler']]['output']]; bv=js['bufferViews'][acc_['bufferView']]
                o=bv.get('byteOffset',0)+acc_.get('byteOffset',0); n=acc_['count']*16; bn[o:o+n]=pb[o:o+n]
assert all(json.dumps(x) for x in [js])
save(sys.argv[2],js,bn); print('merged',sys.argv[2])
