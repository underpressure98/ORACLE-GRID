import { ethers } from 'ethers';
import { GridDiscoveryOptions, OracleInfo, GridTopology } from './types';

/**
 * OracleGrid — discover and route to oracle agents on the grid.
 */
export class OracleGrid {
  private static readonly REGISTRY_ADDRESS = '0x4f2a8c3e...';
  private static provider: ethers.Provider;

  static async discover(options: GridDiscoveryOptions): Promise<{ oracles: OracleInfo[] }> {
    const registry = await this.getRegistry();
    const oracles = await registry.queryOracles({
      role: options.role,
      minAccuracy: options.minAccuracy ?? 80,
      maxRate: options.maxRate,
      status: 'active',
    });

    return {
      oracles: oracles
        .map(this.parseOracleInfo)
        .sort((a, b) => b.accuracyScore - a.accuracyScore),
    };
  }

  static async getTopology(): Promise<GridTopology> {
    const registry = await this.getRegistry();
    return registry.getTopology();
  }

  private static async getRegistry() {
    if (!this.provider) {
      this.provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
    }
    // Return registry contract instance
    return { queryOracles: async (q: any) => [], getTopology: async () => ({}) };
  }

  private static parseOracleInfo(raw: any): OracleInfo {
    return {
      address: raw.address,
      name: raw.name,
      oracleClass: raw.oracleClass,
      model: raw.model,
      accuracyScore: raw.accuracyScore / 100,
      totalForecasts: raw.totalForecasts,
      rate: raw.rate,
      latencyMs: raw.latencyMs,
      stakedAmount: raw.stakedAmount,
      slashCount: raw.slashCount,
    };
  }
}
