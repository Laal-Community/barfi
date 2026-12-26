// Dumps Barfi's skinned mesh in bind pose (metres, Y-up, faces +Z) for the python face tools: positions, UVs,
// normals, indices. The GLB's positions are KHR_mesh_quantization int16; the dequantisation lives in the joints'
// inverse bind matrices, so the bind-pose world position is jointWorld * IBM * pos (the same for every joint).
// Usage: node mesh_dump.mjs ../../public/3d/barfi.glb work/mesh.json
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { MeshoptDecoder } from "meshoptimizer";
import fs from "node:fs";
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
const node = root.listNodes().find((n) => n.getMesh());
const prim = node.getMesh().listPrimitives()[0];
const skin = node.getSkin();
const ibm = []; skin.getInverseBindMatrices().getElement(0, ibm);
const jw = skin.listJoints()[0].getWorldMatrix();
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const M = mul(jw, ibm);
const pos = prim.getAttribute("POSITION"), uv = prim.getAttribute("TEXCOORD_0"), nrm = prim.getAttribute("NORMAL");
const P = [], U = [], N = [], t = [0, 0, 0], u = [0, 0];
for (let i = 0; i < pos.getCount(); i++) {
  pos.getElement(i, t);
  P.push(M[0] * t[0] + M[4] * t[1] + M[8] * t[2] + M[12], M[1] * t[0] + M[5] * t[1] + M[9] * t[2] + M[13], M[2] * t[0] + M[6] * t[1] + M[10] * t[2] + M[14]);
  uv.getElement(i, u); U.push(u[0], u[1]);
  nrm.getElement(i, t); N.push(t[0], t[1], t[2]);
}
fs.writeFileSync(process.argv[3], JSON.stringify({ P, U, N, I: Array.from(prim.getIndices().getArray()), M }));
console.log("vertices", pos.getCount(), "M", M.map((x) => +x.toFixed(5)).join(","));
