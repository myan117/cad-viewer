import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, GeoJSON, useMap } from 'react-leaflet';
import { LatLngBounds, Layer, Marker, DivIcon, CircleMarker, divIcon, circle } from 'leaflet';
import { api } from './api';
import { CoordinateSystem, DXFParseResponse } from './types';
import './App.css';

function MapController({ bounds, onZoomChange }: { bounds: LatLngBounds | null, onZoomChange: (zoom: number) => void }) {
  const map = useMap();

  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds);
    }
  }, [bounds, map]);

  useEffect(() => {
    let rafId: number | null = null;

    const handleZoom = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }

      rafId = requestAnimationFrame(() => {
        const zoom = Math.round(map.getZoom() * 10) / 10; // 소수점 1자리로 반올림
        onZoomChange(zoom);
        rafId = null;
      });
    };

    map.on('zoom', handleZoom);  // zoomend → zoom으로 변경
    handleZoom(); // 초기 줌 레벨 설정

    return () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
      map.off('zoom', handleZoom);
    };
  }, [map, onZoomChange]);

  return null;
}

function App() {
  const [coordinateSystems, setCoordinateSystems] = useState<CoordinateSystem[]>([]);
  const [selectedEpsg, setSelectedEpsg] = useState<string>('EPSG:5186');
  const [file, setFile] = useState<File | null>(null);
  const [geoJsonData, setGeoJsonData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bounds, setBounds] = useState<LatLngBounds | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(13);

  useEffect(() => {
    loadCoordinateSystems();
  }, []);

  const loadCoordinateSystems = async () => {
    try {
      const systems = await api.getCoordinateSystems();
      setCoordinateSystems(systems);
    } catch (err) {
      setError('좌표계 목록을 불러오는데 실패했습니다.');
      console.error(err);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('파일을 선택해주세요.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result: DXFParseResponse = await api.parseDXF(file, selectedEpsg);
      
      if (result.success && result.data.features.length > 0) {
        setGeoJsonData(result.data);
        
        // 바운드 계산
        const coordinates: number[][] = [];
        result.data.features.forEach(feature => {
          if (feature.geometry.type === 'LineString') {
            coordinates.push(...(feature.geometry.coordinates as number[][]));
          } else if (feature.geometry.type === 'Point') {
            coordinates.push(feature.geometry.coordinates as number[]);
          }
        });
        
        if (coordinates.length > 0) {
          const lats = coordinates.map(coord => coord[1]);
          const lngs = coordinates.map(coord => coord[0]);
          
          const newBounds = new LatLngBounds(
            [Math.min(...lats), Math.min(...lngs)],
            [Math.max(...lats), Math.max(...lngs)]
          );
          setBounds(newBounds);
        }
      } else {
        setError('DXF 파일에서 유효한 데이터를 찾을 수 없습니다.');
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'DXF 파일 파싱에 실패했습니다.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <div className="sidebar">
        <h1>CAD Viewer</h1>
        
        <div className="control-group">
          <label>좌표계 선택</label>
          <select 
            value={selectedEpsg} 
            onChange={(e) => setSelectedEpsg(e.target.value)}
            disabled={loading}
          >
            {coordinateSystems.map((sys) => (
              <option key={sys.epsg} value={sys.epsg}>
                {sys.name} ({sys.epsg})
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label>DXF 파일 선택</label>
          <input
            type="file"
            accept=".dxf"
            onChange={handleFileChange}
            disabled={loading}
          />
        </div>

        <button 
          onClick={handleUpload} 
          disabled={!file || loading}
          className="upload-button"
        >
          {loading ? '처리 중...' : '업로드 및 표시'}
        </button>

        {error && <div className="error-message">{error}</div>}
        
        {geoJsonData && (
          <div className="info-panel">
            <h3>파일 정보</h3>
            <p>엔티티 개수: {geoJsonData.features.length}</p>
            <p>좌표계: {selectedEpsg}</p>
          </div>
        )}
      </div>

      <div className="map-container">
        <MapContainer
          center={[37.5665, 126.9780]}
          zoom={13}
          maxZoom={25}
          minZoom={1}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={25}
          />

          {geoJsonData && (
            <GeoJSON
              key={currentZoom}
              data={geoJsonData}
              style={(feature) => ({
                color: feature?.properties?.color ? `#${feature.properties.color.toString(16).padStart(6, '0')}` : '#3388ff',
                weight: 2,
              })}
              pointToLayer={(feature, latlng) => {
                const props = feature.properties;

                // CIRCLE 엔티티는 원으로 표시 (내부 투명)
                if (props.entity_type === 'CIRCLE') {
                  return circle(latlng, {
                    radius: props.radius || 10,
                    color: props.color ? `#${props.color.toString(16).padStart(6, '0')}` : '#3388ff',
                    fillOpacity: 0,
                    weight: 2,
                  });
                }

                // TEXT 엔티티는 텍스트로 표시
                if (props.entity_type === 'TEXT') {
                  const textContent = props.text || '';
                  // 기준 줌 레벨 (13)에서의 크기
                  const baseZoom = 13;
                  // 줌 레벨에 따라 크기 조정 (2의 거듭제곱으로 스케일링)
                  const zoomScale = Math.pow(2, currentZoom - baseZoom);
                  const fontSize = (props.height * 0.1 || 12) * zoomScale;
                  const textColor = props.color ? `#${props.color.toString(16).padStart(6, '0')}` : '#000000';

                  // CAD 정렬 정보 처리
                  const halign = props.halign || 0; // 0=LEFT, 1=CENTER, 2=RIGHT
                  const valign = props.valign || 0; // 0=BASELINE, 1=BOTTOM, 2=MIDDLE, 3=TOP
                  const rotation = -(props.rotation || 0); // 회전 각도 (DXF는 반시계방향, CSS는 시계방향이므로 음수 변환)

                  // CSS text-align 변환
                  let textAlign = 'left';
                  if (halign === 1 || halign === 4) textAlign = 'center'; // CENTER, MIDDLE
                  else if (halign === 2 || halign === 5) textAlign = 'right'; // RIGHT, FIT

                  // 정렬에 따른 offset 계산
                  let transformX = '0%';
                  let transformY = '0%';

                  // 수평 정렬
                  if (halign === 1 || halign === 4) transformX = '-50%'; // CENTER, MIDDLE
                  else if (halign === 2 || halign === 5) transformX = '-100%'; // RIGHT, FIT

                  // 수직 정렬
                  if (valign === 0) transformY = '-70%'; // BASELINE
                  else if (valign === 1) transformY = '-100%'; // BOTTOM
                  else if (valign === 2) transformY = '-50%'; // MIDDLE
                  else if (valign === 3) transformY = '0%'; // TOP

                  const icon = divIcon({
                    html: `<div style="
                      color: ${textColor};
                      font-size: ${fontSize}px;
                      white-space: nowrap;
                      font-weight: bold;
                      text-align: ${textAlign};
                      text-shadow:
                        -1px -1px 0 #fff,
                         1px -1px 0 #fff,
                        -1px  1px 0 #fff,
                         1px  1px 0 #fff;
                      pointer-events: none;
                      transform-origin: left top;
                      transform: translate(${transformX}, ${transformY}) rotate(${rotation}deg);
                    ">${textContent}</div>`,
                    className: 'text-marker',
                    iconSize: undefined,
                    iconAnchor: [0, 0],
                  });
                  return new Marker(latlng, { icon });
                }

                // 기본 마커 (다른 Point 타입)
                return new CircleMarker(latlng, {
                  radius: 5,
                  color: props.color ? `#${props.color.toString(16).padStart(6, '0')}` : '#3388ff',
                });
              }}
            />
          )}

          <MapController bounds={bounds} onZoomChange={setCurrentZoom} />
        </MapContainer>
      </div>
    </div>
  );
}

export default App;
