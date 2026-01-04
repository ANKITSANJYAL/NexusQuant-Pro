import React, { useEffect, useRef, useState } from 'react';
import { createChart, IChartApi, ISeriesApi, UTCTimestamp, MouseEventParams } from 'lightweight-charts';
import { MarketData } from '@/lib/api';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface ChartProps {
  data: MarketData[];
  symbol: string;
  timeframe: string;
}

export const TradingChart: React.FC<ChartProps> = ({ data, symbol, timeframe }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const [visibleRange, setVisibleRange] = useState<{ from: number; to: number } | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { color: '#0a0e1a' },
        textColor: '#d1d4dc',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      width: chartContainerRef.current.clientWidth,
      height: 500,
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 12,
        barSpacing: 6,
        minBarSpacing: 0.5,
        fixLeftEdge: false,
        fixRightEdge: false,
        lockVisibleTimeRangeOnResize: false,
        borderVisible: true,
        borderColor: '#1e293b',
        visible: true,
        tickMarkFormatter: (time: number) => {
          const date = new Date(time * 1000);
          const hours = date.getHours();
          const minutes = date.getMinutes();
          
          // For intraday (hourly) data, show time
          if (timeframe === '1D' || timeframe === '1W') {
            return hours === 0 && minutes === 0
              ? date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
          }
          
          // For longer timeframes, show date
          return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        },
      },
      rightPriceScale: {
        borderVisible: true,
        borderColor: '#1e293b',
        visible: true,
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
        autoScale: true,
      },
      crosshair: {
        vertLine: {
          color: '#9ca3af',
          width: 1,
          style: 0,
          visible: true,
          labelVisible: true,
        },
        horzLine: {
          color: '#9ca3af',
          width: 1,
          style: 0,
          visible: true,
          labelVisible: true,
        },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: {
          time: true,
          price: true,
        },
        axisDoubleClickReset: {
          time: true,
          price: true,
        },
        mouseWheel: true,
        pinch: true,
      },
    });

    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#22c55e',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#22c55e',
      wickDownColor: '#ef4444',
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01,
      },
    });

    // Track visible range changes
    chart.timeScale().subscribeVisibleLogicalRangeChange((range) => {
      if (range) {
        setVisibleRange({ from: range.from, to: range.to });
      }
    });

    chartRef.current = chart;
    candlestickSeriesRef.current = candlestickSeries;

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [timeframe]);

  useEffect(() => {
    if (!candlestickSeriesRef.current || data.length === 0) return;

    const chartData = data
      .map((d) => ({
        time: (new Date(d.timestamp).getTime() / 1000) as UTCTimestamp,
        open: d.open,
        high: d.high,
        low: d.low,
        close: d.close,
      }))
      .sort((a, b) => a.time - b.time);

    candlestickSeriesRef.current.setData(chartData);

    // Fit content to show all data
    chartRef.current?.timeScale().fitContent();
  }, [data]);

  const handleZoomIn = () => {
    if (!chartRef.current) return;
    const timeScale = chartRef.current.timeScale();
    const range = timeScale.getVisibleLogicalRange();
    if (range) {
      const center = (range.from + range.to) / 2;
      const newRange = (range.to - range.from) * 0.7; // Zoom in by 30%
      timeScale.setVisibleLogicalRange({
        from: center - newRange / 2,
        to: center + newRange / 2,
      });
    }
  };

  const handleZoomOut = () => {
    if (!chartRef.current) return;
    const timeScale = chartRef.current.timeScale();
    const range = timeScale.getVisibleLogicalRange();
    if (range) {
      const center = (range.from + range.to) / 2;
      const newRange = (range.to - range.from) * 1.3; // Zoom out by 30%
      timeScale.setVisibleLogicalRange({
        from: Math.max(0, center - newRange / 2),
        to: center + newRange / 2,
      });
    }
  };

  const handleResetZoom = () => {
    chartRef.current?.timeScale().fitContent();
  };

  // Get timeframe label for display
  const getTimeframeLabel = () => {
    switch (timeframe) {
      case '1D': return '1 Day (Hourly)';
      case '1W': return '1 Week (Hourly)';
      case '2W': return '2 Weeks (4H)';
      case '1M': return '1 Month (Daily)';
      case '3M': return '3 Months (Daily)';
      default: return 'Chart';
    }
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-2 px-4">
        <h3 className="text-lg font-semibold text-foreground">
          {symbol} - {getTimeframeLabel()}
        </h3>
        <div className="flex items-center gap-4">
          <div className="flex gap-2">
            <button
              onClick={handleZoomIn}
              className="p-1.5 rounded hover:bg-muted transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              onClick={handleZoomOut}
              className="p-1.5 rounded hover:bg-muted transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              onClick={handleResetZoom}
              className="p-1.5 rounded hover:bg-muted transition-colors"
              title="Fit Content"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
          <div className="text-sm text-muted-foreground">
            {data.length > 0 && (
              <>
                Latest: ${data[0]?.close.toFixed(2)} |
                High: ${Math.max(...data.map(d => d.high)).toFixed(2)} |
                Low: ${Math.min(...data.map(d => d.low)).toFixed(2)} |
                Points: {data.length}
              </>
            )}
          </div>
        </div>
      </div>
      <div ref={chartContainerRef} className="w-full" />
    </div>
  );
};
