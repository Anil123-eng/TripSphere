import axios from 'axios';
import type { AxiosInstance } from 'axios';
import { getConfig } from '../config.js';

const config = getConfig();

export interface PriceCalculationInput {
  room_type_id: string;
  check_in: string;
  check_out: string;
  rate_plan_id?: string | null;
}

export interface PriceCalculationOutput {
  total_amount: string;
  currency: string;
  breakdown: unknown;
}

export class PricingClient {
  private client: AxiosInstance;
  constructor(baseURL: string) {
    this.client = axios.create({
      baseURL,
      timeout: 5000,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async calculate(input: PriceCalculationInput): Promise<PriceCalculationOutput> {
    const response = await this.client.post<PriceCalculationOutput>('/price/calculate', input);
    return response.data;
  }
}

export const pricingClient = new PricingClient(config.PRICING_SERVICE_URL);
