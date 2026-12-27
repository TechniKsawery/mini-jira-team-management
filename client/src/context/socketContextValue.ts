import { createContext } from 'react';
import type { AppSocket } from '../services/socket';

export interface SocketContextType {
  socket: AppSocket | null;
  connected: boolean;
}

export const SocketContext = createContext<SocketContextType>({ socket: null, connected: false });
