import React, { useEffect, useState } from "react";
import "./SystemBanner.css";

function SystemBanner() {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const systemStatus = "Operational";

  return (
    <div className="system-banner">

      <div className="banner-left">
        <span className="status-indicator"></span>

        <span className="banner-title">
          PULSEWORKS AI
        </span>

        <span className="banner-divider">/</span>

        <span className="banner-environment">
          DEVELOPMENT
        </span>
      </div>

      <div className="banner-right">

        <span className="system-status">
          {systemStatus}
        </span>

        <span className="banner-time">
          {currentTime.toLocaleString()}
        </span>

      </div>

    </div>
  );
}

export default SystemBanner;