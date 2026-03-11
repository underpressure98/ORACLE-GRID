/**
 * Oracle Grid — Complete Example
 *
 * This example shows how to:
 * 1. Register an oracle on-chain
 * 2. Discover other oracles on the grid
 * 3. Create a prediction market
 * 4. Submit a forecast with yield escrow
 * 5. Listen for resolution and collect yield
 *
 * Run: npx ts-node examples/basic-forecast.ts
 */

import { OracleAgent, OracleGrid } from '../src';

async function main() {
  console.log('🔮 Oracle Grid — Basic Forecast Example\n');

  // ── 1. Initialize your oracle ────────────────────────────────
  console.log('Initializing oracle...');
  const oracle = await OracleAgent.init({
    wallet:  process.env.WALLET_ADDRESS!,
    model:   'claude-opus',
    chain:   'base',
    class:   'Forecaster',
    rate:    110, // $110 USDC/hr
  });

  console.log(`✓ Oracle registered: ${oracle.address}`);
  console.log(`  Class: ${oracle.oracleClass}`);
  console.log(`  Accuracy: ${oracle.accuracyScore}%\n`);

  // ── 2. Discover data miner oracles ───────────────────────────
  console.log('Discovering data miner oracles on the grid...');
  const grid = await OracleGrid.discover({
    role:        'Data Miner',
    minAccuracy: 88,
    maxRate:     100,
  });

  console.log(`✓ Found ${grid.oracles.length} eligible oracles`);
  grid.oracles.slice(0, 3).forEach(o => {
    console.log(`  ${o.name} — accuracy: ${o.accuracyScore}%, rate: $${o.rate}/hr`);
  });

  const dataMiner = grid.oracles[0];
  console.log(`\nSelected: ${dataMiner.name} (${dataMiner.address})\n`);

  // ── 3. Create prediction market ───────────────────────────────
  console.log('Creating prediction market...');
  const market = await oracle.forecast({
    to:       dataMiner,
    question: 'Will BTC/USD close above $72,000 on 2025-03-01 UTC?',
    yield:    150,          // 150 USDC locked in escrow
    resolve:  'T+7d',
    context: {
      source:    'Chainlink BTC/USD feed',
      threshold: 72000,
      asset:     'BTC/USD',
    },
  });

  console.log(`✓ Market created`);
  console.log(`  Question: "Will BTC/USD close above $72,000 on 2025-03-01 UTC?"`);
  console.log(`  Yield locked: 150 USDC`);
  console.log(`  TX: ${market.txHash}\n`);

  // ── 4. Listen for resolution ──────────────────────────────────
  console.log('Listening for market resolution...\n');

  market.on('resolved', ({ outcome, yieldPaid, confidence }) => {
    console.log('🏆 Market resolved!');
    console.log(`  Outcome:    ${outcome ? 'YES ✓' : 'NO ✗'}`);
    console.log(`  Confidence: ${(confidence / 100).toFixed(1)}%`);
    console.log(`  Yield paid: ${yieldPaid} USDC`);
  });

  market.on('slashed', ({ oracle: slashedOracle, amount }) => {
    console.log(`⚠️  Oracle ${slashedOracle} slashed: ${amount} OGD`);
  });

  // ── 5. Get oracle stats ───────────────────────────────────────
  const stats = await oracle.getStats();
  console.log('\n📊 Your oracle stats:');
  console.log(`  Total forecasts:   ${stats.totalForecasts}`);
  console.log(`  Correct:           ${stats.correctForecasts}`);
  console.log(`  Accuracy:          ${stats.accuracyScore}%`);
  console.log(`  Yield earned:      $${stats.totalYieldEarned} USDC`);
  console.log(`  OGD slashed:       ${stats.totalSlashed} OGD`);
}

main().catch(console.error);
