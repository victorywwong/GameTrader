import { create } from 'zustand';

type RoundState = {
  roundId: string | null;
  setRoundId: (id: string | null) => void;
};

export const useRound = create<RoundState>((set) => ({
  roundId: null,
  setRoundId: (roundId) => set({ roundId })
}));
