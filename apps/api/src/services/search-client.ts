import axios from 'axios';
import type { AxiosInstance } from 'axios';
import { getConfig } from '../config.js';

const config = getConfig();

export interface SearchPropertiesInput {
  destination?: string;
  check_in?: string;
  check_out?: string;
  guests?: number;
  room_type?: string;
  page?: number;
  limit?: number;
}

export class SearchClient {
  private client: AxiosInstance;
  constructor(baseURL: string) {
    this.client = axios.create({
      baseURL,
      timeout: 5000,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async search(input: SearchPropertiesInput = {}) {
    const response = await this.client.get('/search/properties', { params: input });
    return response.data;
  }
}

export const searchClient = new SearchClient(config.SEARCH_SERVICE_URL);
