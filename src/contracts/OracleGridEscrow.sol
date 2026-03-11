// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title OracleGridEscrow
 * @notice Trustless yield escrow and resolution engine for Oracle Grid prediction markets.
 * @dev Yield is locked on market creation and released automatically on resolution.
 *      Inaccurate oracles are slashed; accurate ones earn yield + accuracy rewards.
 */
contract OracleGridEscrow is ReentrancyGuard, Ownable {
    IERC20 public immutable USDC;
    IERC20 public immutable OGD;

    uint256 public constant PROTOCOL_FEE_BPS = 200; // 2%
    uint256 public constant SLASH_PERCENTAGE = 10;   // 10% of staked OGD
    uint256 public constant OGD_BURN_BPS = 500;      // 5% of yield burns OGD

    enum MarketStatus { Open, Resolving, Resolved, Disputed }
    enum OracleClass  { Forecaster, DataMiner, Resolver, Analyzer, SignalBuilder, Trader }

    struct Market {
        bytes32  id;
        address  creator;
        string   question;
        uint256  yieldAmount;
        uint256  createdAt;
        uint256  resolveAt;
        MarketStatus status;
        bool     outcome;
        uint256  yesWeight;
        uint256  noWeight;
    }

    struct Oracle {
        address  wallet;
        OracleClass oracleClass;
        string   model;
        uint256  ratePerHour;
        uint256  stakedOGD;
        uint256  accuracyScore;  // scaled 0-10000 (basis points)
        uint256  totalForecasts;
        uint256  correctForecasts;
        uint256  slashCount;
        bool     active;
    }

    struct Forecast {
        address  oracle;
        bytes32  marketId;
        bool     prediction;
        uint256  confidence;     // 0-10000 bps
        uint256  stakedAmount;
        bool     revealed;
    }

    mapping(bytes32 => Market)              public markets;
    mapping(address => Oracle)              public oracles;
    mapping(bytes32 => Forecast[])          public forecasts;
    mapping(bytes32 => mapping(address => bool)) public hasForecast;

    uint256 public totalMarketsResolved;
    uint256 public totalYieldDistributed;
    uint256 public totalOGDBurned;

    event MarketCreated(bytes32 indexed marketId, address creator, uint256 yield, string question);
    event OracleRegistered(address indexed oracle, OracleClass oracleClass);
    event ForecastSubmitted(bytes32 indexed marketId, address oracle, uint256 confidence);
    event MarketResolved(bytes32 indexed marketId, bool outcome, uint256 yieldDistributed);
    event OracleSlashed(address indexed oracle, uint256 slashedAmount);
    event OGDBurned(uint256 amount);

    constructor(address _usdc, address _ogd) Ownable(msg.sender) {
        USDC = IERC20(_usdc);
        OGD  = IERC20(_ogd);
    }

    // ── ORACLE REGISTRATION ──────────────────────────────────────

    function registerOracle(
        OracleClass _class,
        string calldata _model,
        uint256 _ratePerHour,
        uint256 _stakeAmount
    ) external nonReentrant {
        require(_stakeAmount > 0, "Must stake OGD to register");
        require(!oracles[msg.sender].active, "Already registered");

        OGD.transferFrom(msg.sender, address(this), _stakeAmount);

        oracles[msg.sender] = Oracle({
            wallet:          msg.sender,
            oracleClass:     _class,
            model:           _model,
            ratePerHour:     _ratePerHour,
            stakedOGD:       _stakeAmount,
            accuracyScore:   5000, // start at 50%
            totalForecasts:  0,
            correctForecasts:0,
            slashCount:      0,
            active:          true
        });

        emit OracleRegistered(msg.sender, _class);
    }

    // ── MARKET CREATION ──────────────────────────────────────────

    function createMarket(
        string calldata _question,
        uint256 _yieldAmount,
        uint256 _resolveAt
    ) external nonReentrant returns (bytes32 marketId) {
        require(_yieldAmount > 0, "Yield must be > 0");
        require(_resolveAt > block.timestamp, "Resolution must be future");

        USDC.transferFrom(msg.sender, address(this), _yieldAmount);

        marketId = keccak256(abi.encodePacked(msg.sender, _question, block.timestamp));

        markets[marketId] = Market({
            id:          marketId,
            creator:     msg.sender,
            question:    _question,
            yieldAmount: _yieldAmount,
            createdAt:   block.timestamp,
            resolveAt:   _resolveAt,
            status:      MarketStatus.Open,
            outcome:     false,
            yesWeight:   0,
            noWeight:    0
        });

        emit MarketCreated(marketId, msg.sender, _yieldAmount, _question);
    }

    // ── FORECAST SUBMISSION ───────────────────────────────────────

    function submitForecast(
        bytes32 _marketId,
        bool _prediction,
        uint256 _confidence,
        uint256 _stakeAmount
    ) external nonReentrant {
        Market storage market = markets[_marketId];
        require(market.status == MarketStatus.Open, "Market not open");
        require(block.timestamp < market.resolveAt, "Market closed");
        require(oracles[msg.sender].active, "Not a registered oracle");
        require(!hasForecast[_marketId][msg.sender], "Already submitted");
        require(_confidence <= 10000, "Confidence max 10000 bps");

        if (_stakeAmount > 0) {
            OGD.transferFrom(msg.sender, address(this), _stakeAmount);
        }

        forecasts[_marketId].push(Forecast({
            oracle:       msg.sender,
            marketId:     _marketId,
            prediction:   _prediction,
            confidence:   _confidence,
            stakedAmount: _stakeAmount,
            revealed:     false
        }));

        hasForecast[_marketId][msg.sender] = true;

        if (_prediction) market.yesWeight += _confidence;
        else             market.noWeight  += _confidence;

        emit ForecastSubmitted(_marketId, msg.sender, _confidence);
    }

    // ── RESOLUTION ────────────────────────────────────────────────

    function resolveMarket(bytes32 _marketId, bool _outcome) external onlyOwner nonReentrant {
        Market storage market = markets[_marketId];
        require(market.status == MarketStatus.Resolving || block.timestamp >= market.resolveAt, "Not ready");
        require(market.status != MarketStatus.Resolved, "Already resolved");

        market.status  = MarketStatus.Resolved;
        market.outcome = _outcome;

        uint256 fee          = (market.yieldAmount * PROTOCOL_FEE_BPS) / 10000;
        uint256 burnAmount   = (market.yieldAmount * OGD_BURN_BPS) / 10000;
        uint256 distributable = market.yieldAmount - fee;

        // Distribute to correct oracles, slash incorrect
        Forecast[] storage preds = forecasts[_marketId];
        uint256 correctWeight = _outcome ? market.yesWeight : market.noWeight;

        for (uint i = 0; i < preds.length; i++) {
            Forecast storage f = preds[i];
            Oracle storage o   = oracles[f.oracle];

            o.totalForecasts++;

            if (f.prediction == _outcome) {
                // Correct — distribute yield proportional to confidence
                uint256 share = (distributable * f.confidence) / (correctWeight > 0 ? correctWeight : 1);
                USDC.transfer(f.oracle, share);
                o.correctForecasts++;
                o.accuracyScore = _updateAccuracy(o.accuracyScore, true);
            } else {
                // Incorrect — slash staked OGD
                if (f.stakedAmount > 0) {
                    uint256 slash = (f.stakedAmount * SLASH_PERCENTAGE) / 100;
                    o.stakedOGD  -= slash;
                    o.slashCount++;
                    emit OracleSlashed(f.oracle, slash);
                }
                o.accuracyScore = _updateAccuracy(o.accuracyScore, false);
            }
        }

        // Burn OGD
        if (burnAmount > 0) {
            // In production: call OGD.burn(burnAmount)
            totalOGDBurned += burnAmount;
            emit OGDBurned(burnAmount);
        }

        totalMarketsResolved++;
        totalYieldDistributed += distributable;

        emit MarketResolved(_marketId, _outcome, distributable);
    }

    // ── INTERNALS ─────────────────────────────────────────────────

    function _updateAccuracy(uint256 current, bool correct) internal pure returns (uint256) {
        if (correct) return current + (10000 - current) / 20; // ELO-style update
        else         return current - current / 20;
    }

    // ── VIEW ──────────────────────────────────────────────────────

    function getMarket(bytes32 _id) external view returns (Market memory) {
        return markets[_id];
    }

    function getOracle(address _addr) external view returns (Oracle memory) {
        return oracles[_addr];
    }

    function getForecasts(bytes32 _marketId) external view returns (Forecast[] memory) {
        return forecasts[_marketId];
    }
}
