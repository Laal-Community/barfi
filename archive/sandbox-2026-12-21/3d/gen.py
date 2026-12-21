import sys, shutil, json
from gradio_client import Client, handle_file
import os
c = Client('https://tencent-hunyuan3d-2-1.hf.space/', verbose=False)
r = c.predict(image=handle_file(sys.argv[1]), steps=30, guidance_scale=5.0, seed=1234, octree_resolution=256, check_box_rembg=True, num_chunks=8000, randomize_seed=False, api_name="/generation_all")
print(r[0], r[1], json.dumps(r[3])[:300])
shutil.copy(r[0], sys.argv[2] + '-shape' + r[0][r[0].rfind('.'):])
shutil.copy(r[1], sys.argv[2] + '-tex' + r[1][r[1].rfind('.'):])
