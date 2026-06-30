# Momentum — ADHD를 위한 task 착수 시스템

기존 todo 앱(Todoist, Things 등)은 **정리·우선순위**에 최적화돼 있습니다. 그런데 ADHD의 진짜 병목은 조직화가 아니라 **task initiation(착수)** — "뭘 해야 하는지 알지만 시작 버튼이 안 눌리는" 상태입니다.

Momentum은 이 한 가지에 집중합니다: **착수 비용(activation energy)을 낮춘다.**

React Native(Expo) 기반이라 안드로이드·iOS 모두 동작하며, 우선 **안드로이드** 타깃으로 만들어졌습니다.

---

## 기존 시스템과의 7가지 차이 → 구현 매핑

| ADHD 특성 | 기존 앱 | Momentum의 구현 |
|---|---|---|
| **착수가 문제** | 깔끔한 50개 리스트 = 압도 | `지금` 탭: **"지금 할 한 가지"만** 크게, 나머지는 숨김 (`app/(tabs)/index.tsx`) |
| **task가 블랙박스** | "보고서 작성" 한 줄 | **LLM(Claude)이 우스울 정도로 작은 첫 스텝**으로 분해 (`src/services/llm.ts`) |
| **time blindness** | "2시간 남음" 텍스트 | **Time Disc** — 줄어드는 원으로 시간을 시각화 (`src/components/TimeDisc.tsx`) |
| **object permanence 약함** | 사용자가 열어야 보임 | **적시·적량의 부드러운 푸시 리마인드** (`src/services/notifications.ts`) |
| **수치심 누적** | "47개 overdue" 빨간색 | **shame-zero**: 빨강·벌점 없음. "실패"가 아니라 "아직 안 한 일" (`src/theme/colors.ts`, `app/(tabs)/later.tsx`) |
| **interest-based nervous system** | 중요도순 강제 정렬 | **현재 에너지/흥미에 task를 매칭** (`src/utils/selectNext.ts`, `EnergyPicker`) |
| **결정 마비(freeze)** | 모든 걸 한눈에 | single-focus 뷰 + 의도적 숨김 |

---

## 화면

- **할 일 (Tasks · 기본 탭)** — 앱을 켜면 처음 보이는 탭. 대기 중인 일 목록을 보여주고, 진행도는 채워지기만 하며 경고하지 않습니다. 하단 탭바 **우측 바로 위 ＋ FAB**로 할 일을 추가합니다. 아래엔 "오늘 해낸 것"으로 긍정 강화.
- **지금 (Now)** — 현재 에너지를 고르면, 그 상태에 맞는 task 하나와 *가장 작은 다음 단계*만 큼지막하게 보여줍니다. Time Disc로 **10/25/45/60분 + 그외(직접 입력)** 스프린트. `이 단계 했어요` / `지금 말고`(벌점 없는 미루기).
- **설정 (Settings)** — Claude API 키 / 프록시 URL / 모델 / 리마인드 토글.

---

## 실행

```bash
npm install
npm run android      # 안드로이드 (에뮬레이터 또는 USB 기기 + Expo Go)
# 또는
npm start            # QR로 Expo Go에서 열기
npm run typecheck    # 타입 검사
```

> 안드로이드 네이티브 빌드/APK가 필요하면 `npx expo run:android` 또는 EAS Build를 사용하세요.

---

## task 분해(LLM) 설정

`설정` 탭에서 다음 중 하나를 넣으면 분해 품질이 좋아집니다. **아무것도 안 넣어도** 내장 휴리스틱으로 동작합니다.

- **프록시 URL (권장)** — 직접 만든 백엔드가 Anthropic으로 전달. 키가 기기에 노출되지 않습니다.
- **API 키 (실습/데모용)** — 기기에서 직접 호출. 편하지만 키가 앱에 들어가므로 **실제 배포에는 부적합**합니다.

기본 모델: `claude-opus-4-8` (설정에서 변경 가능). 응답은 structured outputs(JSON schema)로 받아 단계 배열로 파싱합니다.

### 프록시(백엔드) 권장 이유
모바일 클라이언트에 API 키를 심으면 추출될 수 있습니다. 프로덕션에서는 `{ "title": "..." }`를 받아 Anthropic Messages API로 전달하고 결과를 그대로 돌려주는 얇은 엔드포인트를 두고, 그 URL을 `프록시 URL`에 넣으세요.

---

## 구조

```
app/                     # expo-router 화면
  _layout.tsx            # 루트 스택 (+ add 모달)
  (tabs)/
    _layout.tsx          # 탭: 할 일 / 지금 / 설정
    index.tsx            # 할 일 목록 (기본 탭) + ＋ FAB
    now.tsx              # 지금 (single-focus)
    settings.tsx
  add.tsx                # 할 일 추가 (+ LLM 분해)
src/
  types.ts               # 도메인 타입
  theme/colors.ts        # shame-zero 팔레트
  store/useStore.ts      # zustand + AsyncStorage 영속화
  store/derive.ts        # 파생 셀렉터(순수 함수)
  services/llm.ts        # Claude task 분해 (+ 오프라인 폴백)
  services/notifications.ts
  components/TimeDisc.tsx
  components/EnergyPicker.tsx
  utils/selectNext.ts    # 에너지/흥미 매칭 엔진
  utils/id.ts
```

---

## 설계 노트

- **데이터는 전부 로컬**(AsyncStorage). 계정·동기화 없음 — 진입 마찰을 최소화.
- **매칭 엔진**(`selectNext.ts`)은 우선순위 정렬 대신 점수화: 에너지 적합 + 흥미 + 신선도 + *부드러운* 마감 가중치. 에너지보다 많이 요구하는 task는 강하게 감점(고갈된 뇌에 깊은 일을 들이밀지 않기).
- **리마인드는 task당 1회**, 마감 근처에 살짝. 알림 폭격은 무시되기 때문.
