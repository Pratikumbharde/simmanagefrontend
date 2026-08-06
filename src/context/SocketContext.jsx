import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    let newSocket = null;

    if (user && user._id) {
      // Get token from localStorage (same as AuthContext)
      const token = localStorage.getItem('token');

      if (token) {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const socketUrl = apiUrl.replace(/\/api$/, '');

        newSocket = io(socketUrl, {
          auth: { token },
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: 10,
          reconnectionDelay: 1000,
        });

        newSocket.on('connect', () => {
          setIsConnected(true);
        });

        newSocket.on('disconnect', () => {
          setIsConnected(false);
        });

        newSocket.on('connect_error', (error) => {
          // If token expired, try to reconnect with fresh token
          if (error.message === 'Token expired' || error.message === 'Authentication failed') {
            const freshToken = localStorage.getItem('token');
            if (freshToken && freshToken !== token) {
              newSocket.auth = { token: freshToken };
              newSocket.disconnect().connect();
            }
          }
          setIsConnected(false);
        });

        setSocket(newSocket);
      }
    }

    return () => {
      if (newSocket) {
        newSocket.disconnect();
      }
    };
  }, [user?._id]);

  // Join a camera room for detailed monitoring
  const joinCameraRoom = useCallback((cameraId) => {
    if (socket && isConnected) {
      socket.emit('join:camera', cameraId);
    }
  }, [socket, isConnected]);

  // Leave a camera room
  const leaveCameraRoom = useCallback((cameraId) => {
    if (socket && isConnected) {
      socket.emit('leave:camera', cameraId);
    }
  }, [socket, isConnected]);

  // Subscribe to specific events
  const on = useCallback((event, callback) => {
    if (socket) {
      socket.on(event, callback);
      return () => socket.off(event, callback);
    }
    return () => {};
  }, [socket]);

  // Unsubscribe from specific events
  const off = useCallback((event, callback) => {
    if (socket) {
      socket.off(event, callback);
    }
  }, [socket]);

  const value = {
    socket,
    isConnected,
    joinCameraRoom,
    leaveCameraRoom,
    on,
    off,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}

export default SocketContext;