import axios from 'axios';
import { CoordinateSystem, DXFParseResponse } from './types';

const API_BASE_URL = 'http://localhost:8000';

export const api = {
  async getCoordinateSystems(): Promise<CoordinateSystem[]> {
    const response = await axios.get(`${API_BASE_URL}/coordinate-systems`);
    return response.data;
  },

  async parseDXF(
    file: File,
    sourceEpsg: string,
    targetEpsg: string = 'EPSG:4326'
  ): Promise<DXFParseResponse> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await axios.post(
      `${API_BASE_URL}/parse-dxf?source_epsg=${sourceEpsg}&target_epsg=${targetEpsg}`,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },
};
