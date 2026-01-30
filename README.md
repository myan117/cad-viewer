# CAD Viewer Project

DXF/DWG 파일을 웹에서 읽어 지도 위에 표현하고, 수정 및 출력이 가능한 CAD 뷰어

## 기술 스택

### Backend
- **Python 3.10+**
- **FastAPI**: 빠른 API 서버
- **ezdxf**: DXF 파일 파싱 및 생성
- **pyproj**: 좌표계 변환

### Frontend
- **React 18** with **TypeScript**
- **Vite**: 빠른 빌드 도구
- **Leaflet**: 지도 렌더링
- **Axios**: HTTP 클라이언트

## 지원 좌표계

- EPSG:4004 - BESSEL 경/위도
- EPSG:4166 - BESSEL 경/위도 (Korean 1985)
- EPSG:5181 - 중부원점(GRS80)
- EPSG:5185 - 서부원점(GRS80)
- EPSG:5186 - 중부원점(GRS80) - Duplicate
- EPSG:5187 - 동부원점(GRS80)
- EPSG:5188 - 동해(울릉)원점(GRS80)
- EPSG:4326 - WGS84 경/위도 (GPS)
- EPSG:3857 - Web Mercator

## 설치 및 실행

### 1. 백엔드 설정

```bash
cd backend

# 가상환경 생성 (선택사항)
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 의존성 설치
pip install -r requirements.txt

# 서버 실행
python main.py
# 또는
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

백엔드 서버: http://localhost:8000

### 2. 프론트엔드 설정

```bash
cd frontend

# 의존성 설치
npm install

# 개발 서버 실행
npm run dev
```

프론트엔드 서버: http://localhost:5173

## 사용 방법

1. 웹 브라우저에서 `http://localhost:5173` 접속
2. 사이드바에서 원하는 좌표계 선택
3. DXF 파일 업로드
4. "업로드 및 표시" 버튼 클릭
5. 지도에서 CAD 데이터 확인

## API 엔드포인트

### GET /coordinate-systems
지원하는 좌표계 목록 반환

### POST /parse-dxf
DXF 파일을 파싱하고 GeoJSON으로 변환

Parameters:
- `file`: DXF 파일 (multipart/form-data)
- `source_epsg`: 원본 좌표계 (query parameter)
- `target_epsg`: 목표 좌표계 (query parameter, default: EPSG:4326)

### POST /parse-dwg
DWG 파일 파싱 (추후 구현 예정)

## 현재 지원 기능

- ✅ DXF 파일 업로드 및 파싱
- ✅ 좌표계 변환
- ✅ 지도 위에 CAD 데이터 시각화
- ✅ LINE, LWPOLYLINE, CIRCLE, TEXT 엔티티 지원
- ✅ 레이어 및 색상 정보 유지

## 향후 개발 예정

- ⬜ DWG 파일 지원
- ⬜ CAD 데이터 편집 기능
- ⬜ DXF 파일 내보내기
- ⬜ 측정 도구
- ⬜ 레이어 관리
- ⬜ 스타일 커스터마이징
- ⬜ 인쇄 기능
- ⬜ 3D 뷰어

## 프로젝트 구조

```
cad-viewer-project/
├── backend/
│   ├── main.py              # FastAPI 메인 애플리케이션
│   ├── requirements.txt     # Python 의존성
│   └── .env.example         # 환경 변수 예제
├── frontend/
│   ├── src/
│   │   ├── App.tsx          # 메인 React 컴포넌트
│   │   ├── App.css          # 스타일
│   │   ├── api.ts           # API 서비스
│   │   ├── types.ts         # TypeScript 타입 정의
│   │   ├── main.tsx         # React 진입점
│   │   └── index.css        # 글로벌 스타일
│   ├── package.json         # NPM 의존성
│   ├── tsconfig.json        # TypeScript 설정
│   ├── vite.config.ts       # Vite 설정
│   └── index.html           # HTML 템플릿
└── README.md                # 프로젝트 문서
```

## 라이선스

MIT

## 기여

이슈 및 Pull Request 환영합니다!
