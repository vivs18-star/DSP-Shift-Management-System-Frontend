import React, { createContext, useEffect } from 'react';

import { tokenStorage } from '@api/tokenStorage';

import { socket } from '@/socket/index';
import { socketTokenBus } from '@/socket/socketTokenBus';

export const SocketContext = createContext(socket);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  useEffect(() => {
    // Initial connection using the token that exists at mount time.
    const connectSocket = async () => {
      try {
        const token = await tokenStorage.getAccessToken();
        if (token) {
          socket.auth = { token };
          socket.connect();
        }
      } catch (error) {
        console.error('[SocketProvider] Error retrieving token:', error);
      }
    };

    void connectSocket();

    // Whenever the HTTP layer rotates the access token (401 → refresh flow),
    // update socket.auth and reconnect so the server accepts the new credential.
    const offBus = socketTokenBus.on((newToken: string) => {
      socket.auth = { token: newToken };
      // Only force a reconnect if the socket is currently connected; if it is
      // already disconnected, just updating auth is enough — the reconnect
      // attempt below (or socket.io's own retry) will use the updated value.
      if (socket.connected) {
        socket.disconnect();
        socket.connect();
      } else {
        socket.connect();
      }
    });

    // If the server closes the connection for any reason (restart, auth
    // rejection, network blip), try to reconnect using the latest stored token.
    const handleDisconnect = async (reason: string) => {
      // 'io client disconnect' means WE called socket.disconnect() intentionally
      // (e.g. the bus handler above, or the cleanup below). Don't re-connect then.
      if (reason === 'io client disconnect') return;

      try {
        const token = await tokenStorage.getAccessToken();
        if (token) {
          socket.auth = { token };
          socket.connect();
        }
      } catch {
        // Ignore — nothing to do if we can't read the token.
      }
    };

    socket.on('disconnect', handleDisconnect);

    return () => {
      offBus();
      socket.off('disconnect', handleDisconnect);
      socket.disconnect();
    };
  }, []);

  return (
    <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>
  );
};
