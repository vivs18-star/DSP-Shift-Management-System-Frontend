import { useContext, useEffect } from 'react';

import { SocketContext } from '@/socket/socketContext';

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context;
};

export const useSocketListener = <T>(
  event: string,
  handler: (data: T) => void
) => {
  const socket = useSocket();

  useEffect(() => {
    // Debugging: Log initial connection status
    // console.log(`[useSocketListener] Mounted. Connected: ${socket.connected}, ID: ${socket.id}`);

    const onAnyCallback = () => {
      // debug listener
    };

    const onConnectError = () => {
      // connection error handler
    };

    socket.onAny(onAnyCallback);
    socket.on('connect_error', onConnectError);
    socket.on(event, handler);

    return () => {
      socket.offAny(onAnyCallback);
      socket.off(event, handler);
    };
  }, [socket, event, handler]);
};
