# 상가(상권)정보 묶음 파일(data.go.kr 15083033)에서 경기도의 한 네모 안만 뽑는다.
# python tools/shops.py <받은 zip> 37.308,127.094,37.334,127.128 <나올 json> utf-8-sig  → 나온 json 을 tools/local.mjs 뒤에 붙인다.
import zipfile,sys,io,csv,json,collections
z=zipfile.ZipFile(sys.argv[1]);S,W,N,E=map(float,sys.argv[2].split(','))
def nm(i):
  try:return i.filename.encode('cp437').decode('cp949')
  except Exception:return i.filename
i=[i for i in z.infolist() if '_경기_' in nm(i)][0];raw=z.open(i)
r=csv.DictReader(io.TextIOWrapper(raw,encoding=sys.argv[4],errors='replace',newline=''))
o=[]
for d in r:
  try:x,y=float(d['경도']),float(d['위도'])
  except Exception:continue
  if W<x<E and S<y<N:o.append(d)
json.dump(o,open(sys.argv[3],'w',encoding='utf-8'),ensure_ascii=False)
print(len(o))
