import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { createLiveStore } from '../services/liveStore';
import { createSocket, isSocketAuthError, SOCKET_EVENTS } from '../services/socketService';
import { SocketContext } from './socketContextObject';

export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [store] = useState(createLiveStore);
  const [status, setStatus] = useState('connecting');
  const socketRef = useRef(null);

  useEffect(() => {
    if (!token) return undefined;
    const socket = createSocket(token);
    socketRef.current = socket;

    const onConnect = () => setStatus('connected');
    const onDisconnect = (reason) => {
      if (reason === 'io client disconnect') return;
      if (reason === 'io server disconnect') socket.connect();
      setStatus('reconnecting');
    };
    const onConnectError = (err) => setStatus(isSocketAuthError(err) ? 'unauthorized' : 'reconnecting');
    const onReconnectFailed = () => setStatus('offline');
    const onAlert = (payload) => store.pushAlert(payload);
    const onOccupancy = (payload) => store.pushOccupancy(payload);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.io.on('reconnect_failed', onReconnectFailed);
    socket.on(SOCKET_EVENTS.ALERT, onAlert);
    socket.on(SOCKET_EVENTS.LIVE_OCCUPANCY, onOccupancy);
    socket.connect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.io.off('reconnect_failed', onReconnectFailed);
      socket.off(SOCKET_EVENTS.ALERT, onAlert);
      socket.off(SOCKET_EVENTS.LIVE_OCCUPANCY, onOccupancy);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, store]);

  const reconnect = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || socket.connected) return;
    setStatus('connecting');
    socket.connect();
  }, []);

  const value = useMemo(() => ({ status, store, reconnect }), [status, store, reconnect]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
