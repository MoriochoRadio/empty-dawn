"""받아 둔 CC0 재질·모형을 웹용으로 줄인다.  python -I tools/pack.py assets-src public/kit"""
import json, os, struct, sys, io, base64, urllib.parse
from PIL import Image
import concurrent.futures as cf

src, out = sys.argv[1], sys.argv[2]
LAYERS = [('asphalt_02', 3), ('concrete_pavers_02', 2), ('red_brick_03', 1), ('brick_wall_10', 1.9), ('large_red_bricks', 2), ('painted_plaster_wall', 2), ('plastered_wall_04', 3.2),
          ('concrete_wall_008', 2.7), ('concrete_tile_facade', 2.1), ('granite_tile', 2.3), ('long_white_tiles', 1.27), ('painted_metal_shutter', 2), ('worn_shutter', 1.37), ('interior_tiles', 1.9),
          ('laminate_floor_02', 1.7), ('grey_roof_tiles', 3), ('rusty_metal_02', 1), ('wood_table_001', 1.5), ('grass_path_2', 1), ('bark_platanus', 1.5)]
GRAY = {'concrete_pavers_02': 0.85, 'interior_tiles': 0.55, 'painted_plaster_wall': 0.9, 'concrete_wall_008': 0.8}

def tex(a):
    i, (n, size) = a
    d = Image.open(f'{src}/tex/{n}_Diffuse.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)
    if n in GRAY: d = Image.blend(d, d.convert('L').convert('RGB'), GRAY[n])
    d.save(f'{out}/tex/a{i}.webp', quality=80, method=5)
    nr = Image.open(f'{src}/tex/{n}_nor_gl.jpg').convert('RGB').resize((512, 512), Image.LANCZOS).split()
    p = f'{src}/tex/{n}_arm.jpg'
    ar = Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS).split() if os.path.exists(p) else (Image.new('L', (512, 512), 255), Image.new('L', (512, 512), 200))
    q = Image.new('L', (1024, 1024))
    for k, c in enumerate((nr[0], nr[1], ar[1], ar[0])): q.paste(c, (k % 2 * 512, k // 2 * 512))
    q.save(f'{out}/tex/n{i}.webp', quality=82, method=5)
    lin = lambda v: ((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92
    px = list(d.resize((64, 64), Image.BOX).getdata())
    return dict(name=n, size=size, mean=[round(sum(lin(p[c]) for p in px) / len(px), 4) for c in range(3)])

def model(n):
    d = f'{src}/mod/{n}'; g = json.load(open(f'{d}/{n}.gltf', encoding='utf8'))
    raw = [open(os.path.join(d, urllib.parse.unquote(b['uri'])), 'rb').read() for b in g['buffers']]
    big = bytearray(); views = []
    def push(data):
        while len(big) % 4: big.append(0)
        o = len(big); big.extend(data); return o
    for v in g['bufferViews']:
        o = v.get('byteOffset', 0); v2 = dict(v, buffer=0, byteOffset=push(raw[v['buffer']][o:o + v['byteLength']])); views.append(v2)
    for im in g.get('images', []):
        p = os.path.join(d, urllib.parse.unquote(im['uri'])); a = Image.open(p); s = 1024 if n in BIG and 'diff' in p else 512
        a.thumbnail((s, s), Image.LANCZOS); b = io.BytesIO()
        if a.mode in ('RGBA', 'LA', 'PA'): a.convert('RGBA').save(b, 'WEBP', quality=82, method=5)
        else: a.convert('RGB').save(b, 'WEBP', quality=80 if 'diff' in p else 84, method=5)
        o = push(b.getvalue()); views.append(dict(buffer=0, byteOffset=o, byteLength=len(b.getvalue()))); im.clear(); im.update(bufferView=len(views) - 1, mimeType='image/webp')
    for t in g.get('textures', []): t['extensions'] = {'EXT_texture_webp': {'source': t.pop('source')}}
    g['extensionsUsed'] = sorted(set(g.get('extensionsUsed', []) + ['EXT_texture_webp'])); g['bufferViews'] = views; g['buffers'] = [dict(byteLength=len(big))]
    while len(big) % 4: big.append(0)
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(f'{out}/mod/{n}.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(big)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(big), b'BIN\0') + big)
    acc = g['accessors']; lo, hi = [1e9] * 3, [-1e9] * 3; tri = 0
    for m in g['meshes']:
        for p in m['primitives']:
            a = acc[p['attributes']['POSITION']]; tri += acc[p['indices']]['count'] // 3
            for k in range(3): lo[k] = min(lo[k], a['min'][k]); hi[k] = max(hi[k], a['max'][k])
    return n, [round(hi[k] - lo[k], 2) for k in range(3)], tri, os.path.getsize(f'{out}/mod/{n}.glb') // 1024, len(g['meshes']), [m.get('alphaMode') for m in g['materials']]

BIG = {'korean_public_payphone_01', 'covered_car', 'exterior_aircon_unit'}
if __name__ == '__main__':
    for s in ('tex', 'mod'): os.makedirs(f'{out}/{s}', exist_ok=True)
    with cf.ThreadPoolExecutor(8) as ex:
        json.dump(list(ex.map(tex, enumerate(LAYERS))), open(f'{out}/tex/layers.json', 'w'), indent=1)
        for r in ex.map(model, sorted(os.listdir(f'{src}/mod'))): print(*r)
