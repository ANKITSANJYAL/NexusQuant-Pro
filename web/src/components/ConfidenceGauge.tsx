import React from 'react';
import { cn } from '@/lib/utils';

interface ConfidenceGaugeProps {
  confidence: number;
  volatility: number;
}

export const ConfidenceGauge: React.FC<ConfidenceGaugeProps> = ({ confidence, volatility }) => {
  const confidencePercentage = confidence * 100;
  const volatilityPercentage = Math.min(volatility * 100, 100);

  const getConfidenceColor = (conf: number) => {
    if (conf >= 0.8) return 'text-green-500';
    if (conf >= 0.6) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getVolatilityColor = (vol: number) => {
    if (vol < 0.2) return 'text-green-500';
    if (vol < 0.4) return 'text-yellow-500';
    return 'text-red-500';
  };

  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="bg-card border border-border rounded-lg p-4">
        <div className="text-sm text-muted-foreground mb-2">ML Confidence</div>
        <div className={cn('text-3xl font-bold mb-2', getConfidenceColor(confidence))}>
          {confidencePercentage.toFixed(1)}%
        </div>
        <div className="w-full bg-secondary rounded-full h-2">
          <div
            className={cn('h-2 rounded-full transition-all duration-500', getConfidenceColor(confidence).replace('text-', 'bg-'))}
            style={{ width: `${confidencePercentage}%` }}
          />
        </div>
      </div>

      <div className="bg-card border border-border rounded-lg p-4">
        <div className="text-sm text-muted-foreground mb-2">Predicted Volatility</div>
        <div className={cn('text-3xl font-bold mb-2', getVolatilityColor(volatility))}>
          {(volatility * 100).toFixed(1)}%
        </div>
        <div className="w-full bg-secondary rounded-full h-2">
          <div
            className={cn('h-2 rounded-full transition-all duration-500', getVolatilityColor(volatility).replace('text-', 'bg-'))}
            style={{ width: `${volatilityPercentage}%` }}
          />
        </div>
      </div>
    </div>
  );
};
