# Personalist PRO mankenini (MK_DATA) Playbook için ikili dosyaya çevirir.
# Kullanım: python3 convert.py <PRO index.html> <çıkış klasörü>
import sys, json, base64, struct, math, re
import numpy as np

src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
i = s.index('const MK_DATA = ') + len('const MK_DATA = ')
j = s.index('\n', i)
D = json.loads(s[i:j].rstrip().rstrip(';'))

u8 = np.frombuffer(base64.b64decode(D['bin']), dtype=np.uint8)
nv, nt = D['nv'], D['nt']; o = 0
V = np.frombuffer(u8[o:o + nv * 6].tobytes(), dtype='<i2').reshape(nv, 3).astype(np.float64) / 1000; o += nv * 6
W = u8[o:o + nv * 8].reshape(nv, 8).copy(); o += nv * 8
T = np.frombuffer(u8[o:o + nt * 6].tobytes(), dtype='<u2').reshape(nt, 3); o += nt * 6
bones = D['bones']; rest = D['rest']

g8 = np.frombuffer(base64.b64decode(D['gl']['bin']), dtype=np.uint8)
n, gnt = D['gl']['n'], D['gl']['nt']; o = 0
gsrc = np.frombuffer(g8[o:o + n * 2].tobytes(), dtype='<u2'); o += n * 2
guv = np.frombuffer(g8[o:o + n * 4].tobytes(), dtype='<u2').reshape(n, 2); o += n * 4
gcol = g8[o:o + n * 4].reshape(n, 4); o += n * 4
gidx = np.frombuffer(g8[o:o + gnt * 6].tobytes(), dtype='<u2').reshape(gnt, 3)

# forma verisi + forma altında gizlenen üçgenler
ub = np.frombuffer(base64.b64decode(D['uni']['bin']), dtype=np.uint8); q = 0
cloth = []
for k, nv2, nt2 in D['uni']['meta']:
    v = np.frombuffer(ub[q:q + nv2 * 2].tobytes(), dtype='<u2'); q += nv2 * 2
    fq = ub[q:q + nv2].astype(np.float64); q += nv2
    ob = ub[q:q + nv2].astype(np.float64); q += nv2
    q += nv2 * 6
    tt = np.frombuffer(ub[q:q + nt2 * 6].tobytes(), dtype='<u2').reshape(nt2, 3); q += nt2 * 6
    cloth.append((k, v, fq / 20 - 5, ob / 4000, tt))
hb = ub[q:]
hidden = np.array([(hb[t >> 3] >> (7 - (t & 7))) & 1 for t in range(gnt)], dtype=bool)

# köşe normalleri (deri köşesi üzerinden, dikişlerde yumuşak)
Nacc = np.zeros((nv, 3))
P = V[gsrc]
for tri in gidx:
    a, b, c = gsrc[tri[0]], gsrc[tri[1]], gsrc[tri[2]]
    nn = np.cross(V[b] - V[a], V[c] - V[a]); Nacc[a] += nn; Nacc[b] += nn; Nacc[c] += nn
Nn = Nacc / np.maximum(1e-9, np.linalg.norm(Nacc, axis=1, keepdims=True))

def tag_of(name):
    S = 'R' if name.startswith('Right') else 'L' if name.startswith('Left') else ''
    b = re.sub('^(Right|Left)', '', name)
    if b.startswith('Hand'): return 'hand'
    m = {'Neck': 'neck', 'Head': 'head', 'HeadTop_End': 'head', 'Foot': 'foot', 'ToeBase': 'foot', 'Toe_End': 'foot'}.get(b)
    return m or 'body'
btag = [tag_of(b) for b in bones]

# üçgen sınıfı: 0 giysi dokusu · 1 koyu (baş, ayak) · 2 köşe renkli (işaretçiler) ; forma altı gizlenir
cls = []
for t in range(gnt):
    if hidden[t]: cls.append(-1); continue
    vs = gidx[t]; tags = [btag[W[gsrc[v], 0]] for v in vs]
    tg = max(set(tags), key=tags.count)
    if tg in ('head', 'foot'): cls.append(1)
    elif any(gcol[v, 3] < 128 for v in vs): cls.append(2)
    else: cls.append(0)
cls = np.array(cls)

# ayakkabı (PRO'daki kalıp: ayağın kesitini saran halkalar)
def shoe_geom():
    NR, NS = 30, 26
    def sm(a, b, x):
        k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k)
    def L(pts, u):
        for i in range(1, len(pts)):
            if u <= pts[i][0]:
                u0, v0 = pts[i - 1]; u1, v1 = pts[i]; k = (u - u0) / max(1e-6, u1 - u0); return v0 + (v1 - v0) * k * k * (3 - 2 * k)
        return pts[-1][1]
    A0 = [[0, 0.036], [0.25, 0.041], [0.45, 0.04], [0.68, 0.05], [0.85, 0.047], [1, 0.042]]
    B0 = [[0, 0.04], [0.35, 0.042], [0.5, 0.047], [0.7, 0.037], [0.88, 0.032], [1, 0.028]]
    COL = [[0, 0.08], [0.18, 0.071], [0.34, 0.073], [0.5, 0.092], [0.64, 0.112]]
    nVv, nW, nT, nB = [], [], [], []
    for S in ['Right', 'Left']:
        iF, iT = bones.index(S + 'Foot'), bones.index(S + 'ToeBase')
        ids = {bones.index(x) for x in [S + 'Foot', S + 'ToeBase', S + 'Toe_End']}
        fv = [V[v] for v in range(nv) if W[v, 0] in ids]
        zH = min(p[2] for p in fv) - 0.008; zT = max(p[2] for p in fv) + 0.012; zToe = rest[S + 'ToeBase'][2]
        cx0 = rest[S + 'Foot'][0]; med = -1 if S == 'Right' else 1
        ring = []
        for i in range(NR + 1):
            u = i / NR; z = zH + u * (zT - zH); col = L(COL, u) if u < 0.64 else 9
            sl = [p for p in fv if abs(p[2] - z) < 0.018 and p[1] < col]
            a, b, cx = L(A0, u), L(B0, u), cx0 + med * 0.005 * sm(0.5, 0.9, u)
            if len(sl) > 2:
                x0 = min(p[0] for p in sl); x1 = max(p[0] for p in sl); y1 = max(p[1] for p in sl)
                a = max(a, min(0.062, (x1 - x0) / 2 + 0.006)); cx = (x0 + x1) / 2 + med * 0.004 * sm(0.5, 0.9, u)
                if u >= 0.46: b = max(b, min(0.052, (y1 + 0.007) / 2))
            ring.append(dict(u=u, z=z, a=a, b=b, cx=cx, col=col))
        for i in range(NR + 1):
            r = ring[i]
            if 0 < i < NR:
                r['a2'] = (ring[i - 1]['a'] + 2 * r['a'] + ring[i + 1]['a']) / 4; r['b2'] = (ring[i - 1]['b'] + 2 * r['b'] + ring[i + 1]['b']) / 4; r['cx2'] = (ring[i - 1]['cx'] + 2 * r['cx'] + ring[i + 1]['cx']) / 4
            else: r['a2'], r['b2'], r['cx2'] = r['a'], r['b'], r['cx']
        base = len(nVv)
        for i in range(NR + 1):
            r = ring[i]; u = r['u']
            e0 = math.sqrt(max(0, 1 - (1 - u / 0.13) ** 2)) if u < 0.13 else 1
            e1 = math.sqrt(max(0, 1 - ((u - 0.8) / 0.2) ** 2)) if u > 0.8 else 1
            a = r['a2'] * max(e0, 0.02) * max(e1, 0.02); b = r['b2'] * (0.75 + 0.25 * max(e1, 0)) * (0.85 + 0.15 * e0)
            spring = (0.016 * ((u - 0.78) / 0.22) ** 2 if u > 0.78 else 0) + (0.007 * ((0.08 - u) / 0.08) ** 2 if u < 0.08 else 0)
            cy = b + spring; wT = sm(zToe - 0.015, zToe + 0.03, r['z'])
            for jj in range(NS):
                th = jj / NS * math.pi * 2; c = math.cos(th); sn = math.sin(th); p = 7 if sn < 0 else 2.2
                x = r['cx2'] + a * math.copysign(abs(c) ** (2 / p), c); y = cy + b * math.copysign(abs(sn) ** (2 / p), sn)
                if y > r['col']: y = r['col']
                y = max(0, y)
                nVv.append((x, y, r['z'])); nW.append((iF, iT, iF, iF, round((1 - wT) * 255), round(wT * 255), 0, 0)); nB.append(1 if y - spring < 0.016 else 0)
        for i in range(NR):
            for jj in range(NS):
                a = base + i * NS + jj; b2 = base + i * NS + (jj + 1) % NS; c = a + NS; d = b2 + NS
                nT += [(a, c, b2), (b2, c, d)]
    return np.array(nVv), np.array(nW, dtype=np.uint8), np.array(nT), np.array(nB)
SV, SW, ST, SB = shoe_geom()
SN = np.zeros_like(SV)
for a, b, c in ST:
    nn = np.cross(SV[b] - SV[a], SV[c] - SV[a]); SN[a] += nn; SN[b] += nn; SN[c] += nn
SN /= np.maximum(1e-9, np.linalg.norm(SN, axis=1, keepdims=True))

# ana örgü: GL köşeleri + ayakkabı köşeleri
def wnorm(w):
    w = w.astype(np.float64); s = w[:, 4:8].sum(1, keepdims=True); s[s == 0] = 1
    ww = np.round(w[:, 4:8] / s * 255); diff = 255 - ww.sum(1); ww[:, 0] += diff
    return w[:, :4].astype(np.uint8), np.clip(ww, 0, 255).astype(np.uint8)
gi, gw = wnorm(W[gsrc]); si, sw = wnorm(SW)
pos = np.vstack([P, SV]); nrm = np.vstack([Nn[gsrc], SN])
uv = np.vstack([guv, np.zeros((len(SV), 2), np.uint16)])
sidx = np.vstack([gi, si]); swt = np.vstack([gw, sw])
band = np.concatenate([np.zeros(n), SB])   # taban şeridi
vcol = np.vstack([gcol[:, :3], np.zeros((len(SV), 3), np.uint8)])
groups = []; idx = []
for c in (0, 1, 2):
    tri = gidx[cls == c]; groups.append([len(idx) * 3, len(tri) * 3]); idx += tri.tolist()
groups.append([len(idx) * 3, len(ST) * 3]); idx += (ST + n).tolist()

# forma: GL köşesinden, dinlenme normali boyunca dışarı ötelenmiş ayrı örgü
cpos, cnrm, cidx_, cwi, cww, chm, ckind, ctri = [], [], [], [], [], [], [], []
base = 0
for k, v, hm, off, tt in cloth:
    p = P[v] + Nn[gsrc[v]] * off[:, None]; cpos.append(p); cnrm.append(Nn[gsrc[v]])
    a, b = wnorm(W[gsrc[v]]); cwi.append(a); cww.append(b); chm.append(hm); ckind.append(np.full(len(v), k))
    keep = [t for t in tt if max(hm[t[0]], hm[t[1]], hm[t[2]]) >= 0]
    ctri += (np.array(keep) + base).tolist(); base += len(v)
cpos = np.vstack(cpos); cnrm = np.vstack(cnrm); cwi = np.vstack(cwi); cww = np.vstack(cww); chm = np.concatenate(chm); ckind = np.concatenate(ckind)

parts = []; meta = {'bones': bones, 'rest': rest, 'groups': groups, 'n': len(pos), 'ni': len(idx) * 3, 'cn': len(cpos), 'cni': len(ctri) * 3, 'off': {}}
def add(name, arr):
    off = sum(len(p) for p in parts); pad = (-off) % 4
    if pad: parts.append(b'\0' * pad); off += pad
    b = arr.tobytes(); meta['off'][name] = off; parts.append(b)
add('pos', np.round(pos * 1000).astype('<i2'))
add('nrm', np.round(nrm * 127).astype('i1'))
add('uv', uv.astype('<u2'))
add('si', sidx.astype(np.uint8)); add('sw', swt.astype(np.uint8))
add('band', band.astype(np.uint8))
add('col', vcol.astype(np.uint8))
add('idx', np.array(idx, dtype='<u2'))
add('cpos', np.round(cpos * 1000).astype('<i2')); add('cnrm', np.round(cnrm * 127).astype('i1'))
add('csi', cwi.astype(np.uint8)); add('csw', cww.astype(np.uint8))
add('chm', np.round(chm * 100).astype('<i2')); add('ckind', ckind.astype(np.uint8))
add('cidx', np.array(ctri, dtype='<u2'))
open(out + '/manken.bin', 'wb').write(b''.join(parts))
json.dump(meta, open(out + '/manken.json', 'w'), separators=(',', ':'))
open(out + '/manken.jpg', 'wb').write(base64.b64decode(D['tex'].split(',')[1]))
print('köşe', len(pos), 'üçgen', len(idx), 'forma', len(cpos), len(ctri), 'gizli', int(hidden.sum()), 'gruplar', groups)
