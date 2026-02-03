import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  name: string;
  streamKey: string;
  plan: string;
  maxDestinations: number;
}

interface StreamStatus {
  isLive: boolean;
  eventId?: string;
  startedAt?: Date;
  destinations?: {
    id: string;
    status: string;
    viewerCount: number;
  }[];
}

interface AppStore {
  // Auth
  user: User | null;
  token: string | null;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  logout: () => void;

  // Stream
  streamStatus: StreamStatus;
  setStreamStatus: (status: StreamStatus) => void;

  // Destinations
  destinations: any[];
  setDestinations: (destinations: any[]) => void;
  updateDestination: (id: string, updates: any) => void;
}

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      // Auth
      user: null,
      token: null,
      setUser: (user) => set({ user }),
      setToken: (token) => set({ token }),
      logout: () => set({ user: null, token: null }),

      // Stream
      streamStatus: { isLive: false },
      setStreamStatus: (streamStatus) => set({ streamStatus }),

      // Destinations
      destinations: [],
      setDestinations: (destinations) => set({ destinations }),
      updateDestination: (id, updates) =>
        set((state) => ({
          destinations: state.destinations.map((d) =>
            d.id === id ? { ...d, ...updates } : d
          )
        }))
    }),
    {
      name: 'multistream-storage',
      partialize: (state) => ({ token: state.token })
    }
  )
);
