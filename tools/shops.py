# 상가(상권)정보 묶음 파일(data.go.kr 15083033)에서 네모 안의 가게만 뽑는다. 네모를 여러 개 한꺼번에 줄 수 있다.
# python tools/shops.py <받은 zip> <시도 이름> <나올 폴더> <이름>=37.308,127.094,37.334,127.128 ...  → 나온 json 을 tools/local.mjs 뒤에 붙인다.
import csv, io, json, sys, zipfile

z = zipfile.ZipFile(sys.argv[1])
boxes = [(a.split("=")[0], *map(float, a.split("=")[1].split(","))) for a in sys.argv[4:]]


def nm(i):
    try:
        return i.filename.encode("cp437").decode("cp949")
    except Exception:
        return i.filename


f = [i for i in z.infolist() if f"_{sys.argv[2]}_" in nm(i)][0]
rows = csv.DictReader(io.TextIOWrapper(z.open(f), encoding="utf-8-sig", errors="replace", newline=""))
out = {b[0]: [] for b in boxes}
for d in rows:
    try:
        x, y = float(d["경도"]), float(d["위도"])
    except Exception:
        continue
    for n, s, w, t, e in boxes:
        if s < y < t and w < x < e:
            out[n].append(d)
for n, v in out.items():
    json.dump(v, open(f"{sys.argv[3]}/{n}.shops.json", "w", encoding="utf-8"), ensure_ascii=False)
    print(n, len(v))
