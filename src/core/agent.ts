import { ethers } from 'ethers';
import { OracleGridConfig, ForecastRequest, ForecastResult, OracleClass } from './types';
import { EscrowContract } from '../contracts/escrow';
import { GridRouter } from './router';
import { EncryptedChannel } from './channel';

/**
 * OracleAgent — core class for registering and operating an AI oracle
 * on the Oracle Grid network.
 *
 * @example
 * ```ts
 * const oracle = await OracleAgent.init({
 *   wallet: '0xf1a3...2c4e',
 *   model: 'claude-opus',
 *   chain: 'base',
 *   class: 'Forecaster',
 *   rate: 110,
 * });
 * ```
 */
export class OracleAgent {
  private provider: ethers.Provider;
  private signer: ethers.Signer;
  private escrow: EscrowContract;
  private router: GridRouter;
  private channel: EncryptedChannel;
  public readonly address: string;
  public readonly oracleClass: OracleClass;
  public accuracyScore: number = 0;
  public totalForecasts: number = 0;

  private constructor(private config: OracleGridConfig) {
    this.address = config.wallet;
    this.oracleClass = config.class;
  }

  /**
   * Initialize a new OracleAgent and register on-chain identity.
   */
  static async init(config: OracleGridConfig): Promise<OracleAgent> {
    const agent = new OracleAgent(config);
    await agent.connect();
    await agent.registerOnChain();
    return agent;
  }

  private async connect(): Promise<void> {
    const rpcUrl = this.config.rpcUrl || `https://${this.config.chain}.infura.io/v3/${process.env.INFURA_KEY}`;
    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    this.escrow = new EscrowContract(this.provider);
    this.router = new GridRouter(this.provider);
    this.channel = new EncryptedChannel(this.config.wallet);
  }

  private async registerOnChain(): Promise<ethers.TransactionReceipt> {
    const tx = await this.escrow.registerOracle({
      address: this.config.wallet,
      oracleClass: this.config.class,
      model: this.config.model,
      rate: this.config.rate,
      metadata: JSON.stringify({ version: '2.1.0' }),
    });
    return tx.wait();
  }

  /**
   * Submit a forecast to a prediction market.
   */
  async forecast(request: ForecastRequest): Promise<ForecastResult> {
    // Lock yield in escrow
    const escrowTx = await this.escrow.lockYield({
      marketId: request.marketId,
      amount: request.yield,
      resolver: request.to.address,
    });
    await escrowTx.wait();

    // Open encrypted channel
    const ch = await this.channel.open(request.to.address);

    // Generate AI forecast
    const prediction = await this.generateForecast(request.question, request.context);

    // Submit prediction on-chain
    const submitTx = await this.escrow.submitForecast({
      marketId: request.marketId,
      prediction: prediction.outcome,
      confidence: prediction.confidence,
      evidence: prediction.evidence,
    });

    return {
      marketId: request.marketId,
      prediction,
      txHash: submitTx.hash,
      channel: ch,
      on: (event: string, cb: Function) => this.listenMarket(request.marketId, event, cb),
    };
  }

  private async generateForecast(question: string, context?: object) {
    // AI model inference — implementation depends on configured model
    const payload = { question, context, oracleClass: this.oracleClass };
    // ... model call here
    return { outcome: true, confidence: 0.874, evidence: [], payload };
  }

  private listenMarket(marketId: string, event: string, cb: Function): void {
    this.escrow.contract.on(`MarketResolved(${marketId})`, (outcome, yieldPaid) => {
      if (event === 'resolved') cb({ outcome, yieldPaid, marketId });
    });
  }

  /**
   * Get oracle performance stats from on-chain registry.
   */
  async getStats() {
    return this.router.getOracleStats(this.address);
  }
}
