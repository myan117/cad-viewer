from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import ezdxf
from pyproj import Transformer
import json
import tempfile
import os

app = FastAPI(title="CAD Viewer API")

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite 기본 포트
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 지원 좌표계 목록
COORDINATE_SYSTEMS = {
    "EPSG:4004": "BESSEL 경/위도",
    "EPSG:4166": "BESSEL 경/위도 (Korean 1985)",
    "EPSG:5181": "중부원점(GRS80)",
    "EPSG:5185": "서부원점(GRS80)",
    "EPSG:5186": "중부원점(GRS80) - Duplicate",
    "EPSG:5187": "동부원점(GRS80)",
    "EPSG:5188": "동해(울릉)원점(GRS80)",
    "EPSG:4326": "WGS84 경/위도 (GPS)",
    "EPSG:3857": "Web Mercator",
}


class CoordinateSystem(BaseModel):
    epsg: str
    name: str


class DXFParseRequest(BaseModel):
    source_epsg: str
    target_epsg: str = "EPSG:4326"  # 기본값: WGS84


@app.get("/")
async def root():
    return {"message": "CAD Viewer API", "status": "running"}


@app.get("/coordinate-systems", response_model=List[CoordinateSystem])
async def get_coordinate_systems():
    """지원하는 좌표계 목록 반환"""
    return [
        CoordinateSystem(epsg=epsg, name=name)
        for epsg, name in COORDINATE_SYSTEMS.items()
    ]


@app.post("/parse-dxf")
async def parse_dxf(
    file: UploadFile = File(...),
    source_epsg: str = "EPSG:5186",
    target_epsg: str = "EPSG:4326"
):
    """
    DXF 파일을 파싱하고 좌표계를 변환하여 GeoJSON 형식으로 반환
    """
    try:
        # 파일 읽기
        contents = await file.read()

        # 임시 파일로 저장 후 DXF 파싱
        with tempfile.NamedTemporaryFile(delete=False, suffix='.dxf') as tmp_file:
            tmp_file.write(contents)
            tmp_file_path = tmp_file.name

        try:
            # DXF 파일 읽기
            doc = ezdxf.readfile(tmp_file_path)
            msp = doc.modelspace()
        finally:
            # 임시 파일 삭제
            if os.path.exists(tmp_file_path):
                os.unlink(tmp_file_path)
        
        # 좌표 변환기 설정
        transformer = Transformer.from_crs(
            source_epsg, 
            target_epsg, 
            always_xy=True
        )
        
        features = []
        
        # LINE 엔티티 처리
        for entity in msp.query('LINE'):
            start = entity.dxf.start
            end = entity.dxf.end
            
            # 좌표 변환
            start_transformed = transformer.transform(start.x, start.y)
            end_transformed = transformer.transform(end.x, end.y)
            
            feature = {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": [
                        [start_transformed[0], start_transformed[1]],
                        [end_transformed[0], end_transformed[1]]
                    ]
                },
                "properties": {
                    "layer": entity.dxf.layer,
                    "color": entity.dxf.color,
                    "entity_type": "LINE"
                }
            }
            features.append(feature)
        
        # LWPOLYLINE 엔티티 처리
        for entity in msp.query('LWPOLYLINE'):
            coordinates = []
            for point in entity.get_points():
                transformed = transformer.transform(point[0], point[1])
                coordinates.append([transformed[0], transformed[1]])
            
            feature = {
                "type": "Feature",
                "geometry": {
                    "type": "LineString",
                    "coordinates": coordinates
                },
                "properties": {
                    "layer": entity.dxf.layer,
                    "color": entity.dxf.color,
                    "entity_type": "LWPOLYLINE"
                }
            }
            features.append(feature)
        
        # CIRCLE 엔티티 처리
        for entity in msp.query('CIRCLE'):
            center = entity.dxf.center
            radius = entity.dxf.radius
            
            center_transformed = transformer.transform(center.x, center.y)
            
            feature = {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [center_transformed[0], center_transformed[1]]
                },
                "properties": {
                    "layer": entity.dxf.layer,
                    "color": entity.dxf.color,
                    "entity_type": "CIRCLE",
                    "radius": radius
                }
            }
            features.append(feature)
        
        # TEXT 엔티티 처리
        for entity in msp.query('TEXT'):
            # 정렬점이 있으면 align_point 사용, 없으면 insert 사용
            if hasattr(entity.dxf, 'align_point') and entity.dxf.align_point is not None:
                position = entity.dxf.align_point
            else:
                position = entity.dxf.insert

            position_transformed = transformer.transform(position.x, position.y)

            # 정렬 정보 추출
            halign = entity.dxf.get('halign', 0)  # 0=LEFT, 1=CENTER, 2=RIGHT
            valign = entity.dxf.get('valign', 0)  # 0=BASELINE, 1=BOTTOM, 2=MIDDLE, 3=TOP
            rotation = entity.dxf.get('rotation', 0)  # 회전 각도 (도 단위)

            feature = {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [position_transformed[0], position_transformed[1]]
                },
                "properties": {
                    "layer": entity.dxf.layer,
                    "color": entity.dxf.color,
                    "entity_type": "TEXT",
                    "text": entity.dxf.text,
                    "height": entity.dxf.height,
                    "halign": halign,
                    "valign": valign,
                    "rotation": rotation
                }
            }
            features.append(feature)
        
        geojson = {
            "type": "FeatureCollection",
            "features": features
        }
        
        return {
            "success": True,
            "data": geojson,
            "source_epsg": source_epsg,
            "target_epsg": target_epsg,
            "entity_count": len(features)
        }
        
    except Exception as e:
        import traceback
        error_detail = {
            "error": str(e),
            "type": type(e).__name__,
            "traceback": traceback.format_exc()
        }
        print(f"DXF 파싱 오류 상세: {error_detail}")
        raise HTTPException(status_code=400, detail=f"DXF 파싱 오류: {str(e)}")


@app.post("/parse-dwg")
async def parse_dwg(file: UploadFile = File(...)):
    """
    DWG 파일 처리 (추후 구현)
    DWG는 폐쇄 포맷이므로 별도 라이브러리 필요
    """
    raise HTTPException(
        status_code=501, 
        detail="DWG 파일 지원은 추후 구현 예정입니다. 현재는 DXF 파일만 지원합니다."
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
