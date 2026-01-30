export interface CoordinateSystem {
  epsg: string;
  name: string;
}

export interface DXFFeature {
  type: 'Feature';
  geometry: {
    type: 'LineString' | 'Point' | 'Polygon';
    coordinates: number[][] | number[];
  };
  properties: {
    layer: string;
    color: number;
    entity_type: string;
    text?: string;
    height?: number;
    radius?: number;
  };
}

export interface DXFParseResponse {
  success: boolean;
  data: {
    type: 'FeatureCollection';
    features: DXFFeature[];
  };
  source_epsg: string;
  target_epsg: string;
  entity_count: number;
}
