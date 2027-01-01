# 빈 새벽

사람이 거의 사라진 한국을 1인칭으로 걷는 3D 브라우저 게임. 실제 지도의 길, 건물, 숲, 바다, 학교 운동장 위를 걷는다.
설치, 로그인, 서버, 키가 필요 없다. 컴퓨터의 크롬이나 엣지에서 키보드와 마우스로 한다.

**바로 하기: https://moriochoradio.github.io/empty-dawn/**

- 편의점에 켜져 있던 라디오에서 시작해, 테이프를 남긴 사람을 찾아 전국을 도는 여덟 장짜리 이야기가 있다. 부탁을 들어주는 곁가지 일도 있다.
- 길가에 선 차 가운데 열쇠가 꽂힌 차를 몰고, 먼 도시까지 달린다. 기름은 주유소와 기름통으로 채운다.
- 걷다 보면 만나는 이상한 일 열일곱 가지를 사진으로 찍는다. 열여섯 가지를 찍으면 마지막 새벽이 온다.
- 마음에 드는 건물에 들어가 거점으로 삼고 지낸다.
- 쫓아오는 것도, 죽는 일도 없다.

## 실행

```
npm install
npm run dev      # http://localhost:4321/
npm test
npm run build    # dist/ 를 정적 호스팅에 그대로 올리면 된다
```

## 조작

- **빈 새벽**: WASD 걷기, Shift 뛰기, Space 뛰어오르기, C 앉기, L 손전등, H 손 흔들기, E 살펴보기, F 사진, Tab 가방, J 기록장, M 지도, N 소리 끄기, B 이 건물에서 지내기, Esc 멈춤과 설정
- **차**: WASD 몰기, Space 손 브레이크, L 전조등, H 경적, V 차 밖에서 보기, T 먼 도시로 가기, E 내리기

소리 크기, 음악, 마우스 빠르기, 화면 품질은 멈춤 화면에서 바꾼다. 느린 컴퓨터에서는 해상도가 저절로 낮아진다.
진행은 이 브라우저에만 저장된다 (`empty-dawn-v1`, `empty-dawn-set`).

## 어떻게 만들어졌나

- `src/tiles.js`: 지도 타일 한 장을 길, 건물, 숲, 물로 푼다. 지도에 건물이 빠진 길가는 채우고, 건물이 드문 곳은 풀밭과 소나무로, 학교 터는 모래 운동장으로, 제주의 가로수는 야자수로, 건물 사이 빈터는 주차장으로 둔다. `src/hanokzones.js` 안의 건물은 한옥이 된다.
- `src/local.js`, `src/kit/real.js`, `src/kit/cafe.js`: 진짜 건물 윤곽, 층수, 가게 이름을 쓰는 동네 열여섯 곳(서울 양평동 · 강남 · 홍대 · 을지로, 인천, 용인 보정동, 동탄, 대전, 광주, 목포, 여수, 대천, 안면도, 속초, 대구, 해운대). 네모는 `tools/towns.json` 에 있고, `tools/shops.py` 로 가게를 뽑은 뒤 `node tools/local.mjs` 로 만든다.
- `src/drive.js`, `src/kit/cockpit.js`: 차 몰기와 운전석. `src/body.js`, `src/kit/arms.js`: 손과 몸짓.
- `src/tale.js`: 이야기, 테이프, 라디오, 부탁.
- `src/kit/posts.js`: 나무, 전봇대, 자판기, 정류장과 지하철 벽처럼 몸이 걸리는 것들.
- `src/kit/`: 도시. 벽, 간판, 땅, 나무, 한옥, 방, 조명, 그림자, 거울 반사, 화면 후처리.
- `src/materials.js`: 하늘과 구름, 해와 달.
- `src/interior.js`, `src/kit/ondol.js`: 건물 안. 편의점, 마트, 백화점, 찜질방, 한옥 등.
- `src/phenomena.js`, `src/wonder.js`, `src/story.js`: 이상한 일, 재난문자, 일정.
- `src/folk.js`, `src/kit/doll.js`, `src/kit/who.js`: 거리에서 만나는 사람. 눈 깜빡임, 시선, 말할 때의 입, 머리카락.
- `tools/folk/`, `folk.html`: 그 사람들을 짓는 도구. `node tools/folk/build.cjs <원본 VRM 폴더>`. 빌드에는 들어가지 않는다.
- `dev.html`: 만들 때 재질과 모형을 보는 화면. 빌드에는 들어가지 않는다.

## 출처

- 열여섯 동네의 가게 이름: 소상공인시장진흥공단 [상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do) 2026년 9월 자료(이용허락범위 제한 없음)에서 길에 간판을 거는 업종만 골라 썼다.
- 지도: © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright), 타일은 [OpenFreeMap](https://openfreemap.org), 장소 검색은 [Nominatim](https://nominatim.org). 찾기를 누르거나 지도에서 곳을 고를 때만 한 번 묻는다.
- 재질과 일부 모형: [Poly Haven](https://polyhaven.com) (CC0)
- 거리와 마지막 새벽에 만나는 열여덟 사람(`public/kit/folk`): VRoid Studio 기본 모델을 바탕으로 얼굴, 머리, 옷을 고쳐 만들었다.
  - AvatarSample A, B, C (pixiv): [VRoid 기본 모델 이용 조건](https://vroid.pixiv.help/hc/en-us/articles/4402394424089)을 따른다. CC0 이 아니므로 이 폴더의 모델을 떼어 쓸 때는 그 조건을 확인해야 한다.
  - Base Female, Base Male, HairSample Female, HairSample Male (VRoid): CC0
- 글꼴: Google Fonts (Gothic A1 외)

`public/local/*.json` 의 건물 자료는 OpenStreetMap 에서 뽑은 것이라 [ODbL](https://opendatacommons.org/licenses/odbl/) 을 따른다.

건물 안, 파출소 위치, 재난문자는 모두 지어낸 것이다. 가게 이름도 위의 열여섯 동네 말고는 지어낸 것이고, 그 동네에서도 간판의 생김새와 자리는 실제와 다르다. 게임 속 일은 실제 가게와 관계가 없다.
