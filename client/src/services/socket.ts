import { io, type Socket } from 'socket.io-client';
import { supabase } from '../supabaseClient';
import { SERVER_URL } from './apiService';

export type AppSocket = Pick<Socket, 'on' | 'off' | 'emit' | 'active' | 'connect' | 'close'>;

let createSocket = (): AppSocket =>
  io(SERVER_URL, {
    // Token pobierany przy każdym (re)połączeniu, żeby zawsze był świeży
    auth: async (cb) => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        cb({ token: session?.access_token ?? '' });
      } catch {
        cb({ token: '' });
      }
    },
  });

/** Podmiana połączenia, używana w wersji demo działającej bez serwera. */
export const setSocketFactory = (next: () => AppSocket) => {
  createSocket = next;
};

export const connectSocket = () => createSocket();
