import { create } from 'zustand';
import { MarketData, VolatilityPrediction } from '@/lib/api';

interface AppState {
  selectedSymbol: string;
  setSelectedSymbol: (symbol: string) => void;

  marketData: MarketData[];
  setMarketData: (data: MarketData[]) => void;

  predictions: VolatilityPrediction[];
  setPredictions: (predictions: VolatilityPrediction[]) => void;

  chatMessages: { role: 'user' | 'assistant'; content: string }[];
  addChatMessage: (message: { role: 'user' | 'assistant'; content: string }) => void;

  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
}

export const useStore = create<AppState>((set) => ({
  selectedSymbol: 'AAPL',
  setSelectedSymbol: (symbol) => set({ selectedSymbol: symbol }),

  marketData: [],
  setMarketData: (data) => set({ marketData: data }),

  predictions: [],
  setPredictions: (predictions) => set({ predictions }),

  chatMessages: [],
  addChatMessage: (message) =>
    set((state) => ({ chatMessages: [...state.chatMessages, message] })),

  isLoading: false,
  setIsLoading: (loading) => set({ isLoading: loading }),
}));
