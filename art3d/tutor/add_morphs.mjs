// Adds the viseme morph targets (work/morphs.json from build_morphs.py) to Barfi's GLB and writes it back
// meshopt-compressed. Targets are int16 normalized (KHR_mesh_quantization) in the mesh's own quantized units, so the
// mostly-zero deltas compress to almost nothing. Names go to mesh.extras.targetNames (three.js morphTargetDictionary).
// Usage: node add_morphs.mjs ../../public/3d/barfi.glb work/morphs.json ../../public/3d/barfi.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import fs from "node:fs";
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const [src, morphFile, dst] = process.argv.slice(2);
const doc = await io.read(src);
const root = doc.getRoot();
const node = root.listNodes().find((n) => n.getMesh());
const mesh = node.getMesh();
const prim = mesh.listPrimitives()[0];
for (const t of prim.listTargets()) { prim.removeTarget(t); t.dispose(); }
const skin = node.getSkin();
const ibm = []; skin.getInverseBindMatrices().getElement(0, ibm);
const jw = skin.listJoints()[0].getWorldMatrix();
const scale = jw[0] * ibm[0];                       // world metres per mesh unit (uniform: 0.5)
const morphs = JSON.parse(fs.readFileSync(morphFile, "utf8"));
const n = prim.getAttribute("POSITION").getCount();
const buffer = root.listBuffers()[0];
const names = [];
for (const [name, { idx, d }] of Object.entries(morphs)) {
  const arr = new Int16Array(n * 3);
  idx.forEach((v, k) => { for (let c = 0; c < 3; c++) arr[v * 3 + c] = Math.max(-32767, Math.min(32767, Math.round((d[k][c] / scale) * 32767))); });
  const acc = doc.createAccessor(`viseme_${name}`).setType("VEC3").setArray(arr).setNormalized(true).setBuffer(buffer);
  prim.addTarget(doc.createPrimitiveTarget(`viseme_${name}`).setAttribute("POSITION", acc));
  names.push(`viseme_${name}`);
}
mesh.setWeights(names.map(() => 0));
mesh.setExtras({ ...(mesh.getExtras() ?? {}), targetNames: names });
await io.write(dst, doc);
console.log("targets", names.length, "bytes", fs.statSync(dst).size);
