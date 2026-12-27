import React, { useEffect, useState } from 'react';
import { SocketContext } from './socketContextValue';
import toast from 'react-hot-toast';
import { connectSocket, type AppSocket } from '../services/socket';
import { errorText } from '../services/errors';

export const SocketProvider: React.FC<{ children: React.ReactNode, userId?: string }> = ({ children, userId }) => {
  const [socket, setSocket] = useState<AppSocket | null>(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!userId) return;

    const newSocket = connectSocket();

    newSocket.on('connect', () => {
      setConnected(true);
      // IDENTYFIKUJEMY SIĘ NA SERWERZE
      newSocket.emit('identify', userId);
    });

    // OBSŁUGA POWIADOMIEŃ NA ŻYWO (TOAST)
    newSocket.on('receive_notification', (data: { title: string, content: string }) => {
      toast.success(`${data.title}: ${data.content}`, {
        duration: 5000,
        position: 'top-right',
      });
    });

    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    newSocket.on('connect_error', (err) => {
      console.error('Połączenie WebSocket odrzucone:', errorText(err));
      setConnected(false);
      // Socket.IO nie ponawia połączenia odrzuconego przez serwer (np. chwilowa awaria
      // weryfikacji tokenu), więc robimy to sami.
      if (!newSocket.active) {
        clearTimeout(retryTimer);
        retryTimer = setTimeout(() => newSocket.connect(), 5000);
      }
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    // Połączenie powstaje w efekcie, więc dopiero tu można je udostępnić komponentom
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(newSocket);

    return () => {
      clearTimeout(retryTimer);
      newSocket.close();
    };
  }, [userId]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};
