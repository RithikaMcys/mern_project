import { createContext, useContext, useEffect, useState } from "react";

import { getAccessToken } from "../services/authStorage";
import { API_BASE_URL } from "../services/api";

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => Boolean(getAccessToken())
  );
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const syncAuthState = () => {
      setIsAuthenticated(Boolean(getAccessToken()));
    };

    window.addEventListener("pulseworks:auth-changed", syncAuthState);
    return () => {
      window.removeEventListener("pulseworks:auth-changed", syncAuthState);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setSocket(null);
      return undefined;
    }

    let socketClient;
    let active = true;

    const reconnectWithRefreshedCookie = () => {
      if (!socketClient) return;
      socketClient.disconnect();
      socketClient.connect();
    };

    window.addEventListener(
      "pulseworks:token-refreshed",
      reconnectWithRefreshedCookie
    );

    import("socket.io-client")
      .then(({ io }) => {
        if (!active) return;

        socketClient = io(new URL(API_BASE_URL).origin, {
          withCredentials: true
        });
        setSocket(socketClient);
      })
      .catch((error) => {
        console.error("Failed to load Socket.IO client:", error);
      });

    return () => {
      active = false;
      window.removeEventListener(
        "pulseworks:token-refreshed",
        reconnectWithRefreshedCookie
      );
      socketClient?.disconnect();
    };
  }, [isAuthenticated]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
