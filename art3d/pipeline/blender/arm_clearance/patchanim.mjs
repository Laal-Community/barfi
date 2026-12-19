// node patchanim.mjs (whole sampler replaced: gltf-transform optimize had resampled the public keys) public.glb fixed-plain.glb out.glb [clip,clip]: copy Arm/ForeArm rotation keyframes of the listed clips from fixed into public, keep everything else
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'; import { resample, prune } from '@gltf-transform/functions';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const [pubP,fixP,outP,clipsArg]=process.argv.slice(2); const clips=new Set(clipsArg.split(','));
const pub=await io.read(pubP), fix=await io.read(fixP); let n=0;
const BONES=new Set(['LeftArm','RightArm','LeftForeArm','RightForeArm'].map(b=>'mixamorig'+b));
const key=c=>(c.getTargetNode().getName().replace(':',''))+'|'+c.getTargetPath();
for(const a of pub.getRoot().listAnimations()){ if(!clips.has(a.getName()))continue;
  const fa=fix.getRoot().listAnimations().find(x=>x.getName()===a.getName()); const fm=new Map(fa.listChannels().map(c=>[key(c),c]));
  for(const c of a.listChannels()){ const nm=c.getTargetNode().getName().replace(':',''); if(c.getTargetPath()!=='rotation'||!BONES.has(nm))continue;
    const fc=fm.get(key(c)); const fs=fc.getSampler(), buf=pub.getRoot().listBuffers()[0];
    const inp=pub.createAccessor().setType('SCALAR').setArray(new Float32Array(fs.getInput().getArray())).setBuffer(buf);
    const out=pub.createAccessor().setType('VEC4').setArray(new Float32Array(fs.getOutput().getArray())).setBuffer(buf);
    const old=c.getSampler(); const smp=pub.createAnimationSampler().setInput(inp).setOutput(out).setInterpolation(fs.getInterpolation());
    a.addSampler(smp); c.setSampler(smp); if(old.listParents().filter(p=>p.propertyType==='AnimationChannel').length===0) old.dispose(); n++; } }
await pub.transform(resample(),prune()); await io.write(outP,pub); console.log('patched channels',n);
