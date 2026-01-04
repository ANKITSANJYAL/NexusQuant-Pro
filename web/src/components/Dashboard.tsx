import React, { useEffect, useState } from 'react';
import { TrendingUp, Activity, DollarSign, BarChart3, Info } from 'lucide-react';
import { useStore } from '@/store/appStore';
import { TradingChart } from '@/components/TradingChart';
import { FeatureImportance } from '@/components/FeatureImportance';
import { ConfidenceGauge } from '@/components/ConfidenceGauge';
import { ChatSidebar } from '@/components/ChatSidebar';
import { marketApi, mlApi } from '@/lib/api';
import { formatCurrency, formatNumber } from '@/lib/utils';

const KPI_INFO = {
  price: {
    title: "Stock Price",
    description: "Current trading price per share. Shows the latest market value and percentage change from opening price."
  },
  rsi: {
    title: "RSI (Relative Strength Index)",
    description: "Momentum indicator (0-100). Above 70 = overbought (potential sell), below 30 = oversold (potential buy), 30-70 = neutral."
  },
  volatility: {
    title: "Volatility (Annualized)",
    description: "Measures price fluctuation risk. Higher volatility = higher risk but more trading opportunity. Used to assess portfolio risk."
  },
  macd: {
    title: "MACD (Moving Average Convergence Divergence)",
    description: "Trend indicator. Positive = bullish momentum, negative = bearish momentum. Signal line shows trend strength."
  }
};

const Tooltip = ({ children, content }: { children: React.ReactNode; content: string }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative inline-block">
      <div
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
      >
        {children}
      </div>
      {show && (
        <div className="absolute z-50 w-64 p-3 text-xs bg-gray-900 text-white rounded-lg shadow-lg -top-2 left-full ml-2">
          {content}
          <div className="absolute top-3 -left-1 w-2 h-2 bg-gray-900 transform rotate-45"></div>
        </div>
      )}
    </div>
  );
};

export const Dashboard: React.FC = () => {
  const { selectedSymbol, setSelectedSymbol, marketData, setMarketData, predictions, setPredictions } = useStore();
  const [symbols, setSymbols] = useState<string[]>(['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'AMZN']);
  const [filteredSymbols, setFilteredSymbols] = useState<string[]>(['AAPL', 'GOOGL', 'MSFT', 'TSLA', 'AMZN']);
  const [searchTerm, setSearchTerm] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [chartTimeframe, setChartTimeframe] = useState<'1D' | '1W' | '2W' | '1M' | '3M'>('1M');
  const [latestPrediction, setLatestPrediction] = useState<any>(null);
  const [isLoadingPrediction, setIsLoadingPrediction] = useState(false);

  useEffect(() => {
    loadSymbols();
  }, []);

  useEffect(() => {
    if (selectedSymbol) {
      loadMarketData();
      loadPredictions();
      loadCompanyName();
    }
  }, [selectedSymbol, chartTimeframe]);

  useEffect(() => {
    if (searchTerm) {
      const filtered = symbols.filter((symbol: string) =>
        symbol.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredSymbols(filtered);
    } else {
      setFilteredSymbols(symbols);
    }
  }, [searchTerm, symbols]);

  const loadSymbols = async () => {
    try {
      const response = await marketApi.getSymbols();
      if (response.data.length > 0) {
        const symbolList = response.data.map((s: any) => s.symbol);
        setSymbols(symbolList);
      }
    } catch (error) {
      console.error('Error loading symbols:', error);
    }
  };

  const loadCompanyName = async () => {
    try {
      const response = await marketApi.getCompanyName(selectedSymbol);
      if (response.data.found) {
        setCompanyName(response.data.name);
      } else {
        setCompanyName(selectedSymbol);
      }
    } catch (error) {
      console.error('Error loading company name:', error);
      setCompanyName(selectedSymbol);
    }
  };

  const loadMarketData = async () => {
    try {
      const days = getDaysForTimeframe(chartTimeframe);
      console.log(`Loading ${chartTimeframe} data for ${selectedSymbol} (${days} days)`);
      const response = await marketApi.getAggregatedData(selectedSymbol, chartTimeframe, days);
      console.log(`Received ${response.data.length} data points`);
      setMarketData(response.data);
    } catch (error) {
      console.error('Error loading market data:', error);
    }
  };

  const getDaysForTimeframe = (timeframe: '1D' | '1W' | '2W' | '1M' | '3M') => {
    switch (timeframe) {
      case '1D': return 5;       // Last 5 days of hourly data (better zoom)
      case '1W': return 7;       // Last 7 days of hourly data
      case '2W': return 14;      // Last 14 days (4-hour candles)
      case '1M': return 30;      // Last 30 days (daily candles)
      case '3M': return 90;      // Last 90 days (daily candles)
      default: return 30;
    }
  };

  const loadPredictions = async () => {
    try {
      const response = await mlApi.getPredictions(selectedSymbol, 10);
      setPredictions(response.data);
      if (response.data.length > 0) {
        setLatestPrediction(response.data[0]);
      }
    } catch (error) {
      console.error('Error loading predictions:', error);
    }
  };

  const handlePredict = async () => {
    setIsLoadingPrediction(true);
    try {
      const response = await mlApi.predictVolatility(selectedSymbol);
      setLatestPrediction(response.data);
      await loadPredictions();
    } catch (error) {
      console.error('Error generating prediction:', error);
      alert('Failed to generate prediction. Please ensure data is ingested and model is trained.');
    } finally {
      setIsLoadingPrediction(false);
    }
  };

  const latestData = marketData[0];

  return (
    <div className="h-screen flex flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-6 h-6 text-primary" />
              <h1 className="text-2xl font-bold">NexusQuant Pro</h1>
              <span className="ml-2 text-xs px-2 py-1 bg-primary/10 text-primary rounded">
                {symbols.length} stocks
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search ticker..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-secondary border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary w-32"
              />
              <select
                value={selectedSymbol}
                onChange={(e) => {
                  const newSymbol = e.target.value;
                  console.log('Ticker selected:', newSymbol);
                  setSelectedSymbol(newSymbol);
                  setSearchTerm(''); // Clear search after selection
                }}
                className="bg-secondary border border-border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {filteredSymbols.slice(0, 100).map((symbol) => (
                  <option key={symbol} value={symbol}>
                    {symbol}
                  </option>
                ))}
                {filteredSymbols.length > 100 && (
                  <option disabled>... and {filteredSymbols.length - 100} more</option>
                )}
              </select>
            </div>
            <div className="flex flex-col">
              <div className="text-sm text-muted-foreground">Selected Stock</div>
              <div className="text-lg font-semibold">{companyName || selectedSymbol}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Tooltip content="Fetches latest market data, runs it through our XGBoost ML model, predicts future volatility (risk), and shows which indicators influenced the prediction most.">
              <Info className="w-4 h-4 text-muted-foreground cursor-help" />
            </Tooltip>
            <button
              onClick={handlePredict}
              disabled={isLoadingPrediction}
              className="bg-primary text-primary-foreground px-4 py-2 rounded-lg hover:opacity-90 transition-opacity flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Activity className="w-4 h-4" />
              {isLoadingPrediction ? 'Analyzing...' : 'Analyze & Predict'}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {latestData && (
            <div className="grid grid-cols-4 gap-4">
              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">Price</span>
                  <Tooltip content={KPI_INFO.price.description}>
                    <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                  </Tooltip>
                </div>
                <div className="text-2xl font-bold">{formatCurrency(latestData.close)}</div>
                <div className="text-sm text-green-500">
                  {latestData.close > latestData.open ? '+' : ''}
                  {formatNumber(((latestData.close - latestData.open) / latestData.open) * 100)}%
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">RSI</span>
                  <Tooltip content={KPI_INFO.rsi.description}>
                    <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                  </Tooltip>
                </div>
                <div className="text-2xl font-bold">{formatNumber(latestData.rsi || 0)}</div>
                <div className="text-sm text-muted-foreground">
                  {latestData.rsi && latestData.rsi > 70 ? 'Overbought' : latestData.rsi && latestData.rsi < 30 ? 'Oversold' : 'Neutral'}
                </div>
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">Volatility</span>
                  <Tooltip content={KPI_INFO.volatility.description}>
                    <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                  </Tooltip>
                </div>
                <div className="text-2xl font-bold">{formatNumber((latestData.volatility || 0) * 100)}%</div>
                <div className="text-sm text-muted-foreground">Annualized</div>
              </div>

              <div className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">MACD</span>
                  <Tooltip content={KPI_INFO.macd.description}>
                    <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                  </Tooltip>
                </div>
                <div className="text-2xl font-bold">{formatNumber(latestData.macd || 0, 4)}</div>
                <div className="text-sm text-muted-foreground">Signal: {formatNumber(latestData.signal_line || 0, 4)}</div>
              </div>
            </div>
          )}

          <div className="bg-card border border-border rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Price Chart</h2>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Timeframe:</span>
                {(['1D', '1W', '2W', '1M', '3M'] as const).map((tf) => (
                  <button
                    key={tf}
                    onClick={() => setChartTimeframe(tf)}
                    className={`px-3 py-1 rounded text-sm transition-colors ${
                      chartTimeframe === tf
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>
            {marketData.length > 0 ? (
              <TradingChart data={marketData} symbol={selectedSymbol} timeframe={chartTimeframe} />
            ) : (
              <div className="h-[500px] flex items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <p className="text-lg mb-2">No market data available</p>
                  <p className="text-sm">Select a symbol and click "Analyze & Predict" to load data</p>
                </div>
              </div>
            )}
          </div>

          {latestPrediction && (
            <>
              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">Latest Prediction</h2>
                  <Tooltip content="Our XGBoost model predicts future price volatility (risk level) based on technical indicators. Higher predicted volatility means higher expected price swings.">
                    <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                  </Tooltip>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <div className="text-sm text-muted-foreground mb-1">Predicted Volatility</div>
                    <div className="text-2xl font-bold text-primary">
                      {formatNumber((latestPrediction.predicted_volatility || 0) * 100, 2)}%
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Expected price swing</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground mb-1">Current Volatility</div>
                    <div className="text-2xl font-bold">
                      {formatNumber((latestPrediction.current_volatility || 0) * 100, 2)}%
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Historical baseline</div>
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground mb-1">Confidence</div>
                    <div className="text-2xl font-bold text-green-500">
                      {formatNumber((latestPrediction.confidence || 0) * 100, 0)}%
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Model certainty</div>
                  </div>
                </div>
                <div className="mt-4 p-4 bg-secondary rounded-lg">
                  <p className="text-sm">
                    {latestPrediction.predicted_volatility > latestPrediction.current_volatility ? (
                      <span className="text-red-500">⚠️ Volatility expected to increase. Consider risk management strategies.</span>
                    ) : (
                      <span className="text-green-500">✓ Volatility expected to remain stable or decrease.</span>
                    )}
                  </p>
                </div>
              </div>

              <ConfidenceGauge
                confidence={latestPrediction.confidence}
                volatility={latestPrediction.predicted_volatility}
              />

              <div className="bg-card border border-border rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">Feature Importance (SHAP Values)</h2>
                  <Tooltip content="SHAP values show which technical indicators had the most impact on this prediction. Higher bars = more influence. This explains WHY the model made its prediction.">
                    <Info className="w-4 h-4 text-muted-foreground cursor-help" />
                  </Tooltip>
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  Shows which indicators had the most impact on this prediction
                </p>
                <FeatureImportance importance={latestPrediction.feature_importance} />
              </div>
            </>
          )}
        </div>

        <div className="w-96">
          <ChatSidebar />
        </div>
      </div>
    </div>
  );
};
