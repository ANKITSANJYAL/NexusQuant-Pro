import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

interface FeatureImportanceProps {
  importance: Record<string, number>;
}

export const FeatureImportance: React.FC<FeatureImportanceProps> = ({ importance }) => {
  const data = Object.entries(importance)
    .map(([name, value]) => ({
      name: name.replace('_', ' ').toUpperCase(),
      value: Math.abs(value),
      fill: value >= 0 ? '#22c55e' : '#ef4444',
    }))
    .slice(0, 8);

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="horizontal">
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
          <XAxis type="number" stroke="#64748b" />
          <YAxis dataKey="name" type="category" stroke="#64748b" width={100} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f172a',
              border: '1px solid #1e293b',
              borderRadius: '8px',
            }}
            labelStyle={{ color: '#e2e8f0' }}
          />
          <Bar dataKey="value" fill="#3b82f6" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
