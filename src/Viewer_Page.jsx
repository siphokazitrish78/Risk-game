
import { useEffect, useState } from "react";
import "./Viewer_Page.css";
import ViewerBattlefield from "./Viewer_Battlefield";



export default function ViewerPage({ onLogin, onSignup }) {
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(true);

 

useEffect(() => {
  if (!playing) return;

  const timer = setTimeout(() => {
    if (elapsed >= 25) {
      setElapsed(26);
      setPlaying(false);
    } else {
      setElapsed(elapsed + 1);
    }
  }, 1000);

  return () => clearTimeout(timer);
}, [playing, elapsed]);

  function replay() {
    setElapsed(0);
    setPlaying(true);
  }

  return (
    <main className="viewer-page">
      <div className="viewer-content">
        <span className="viewer-eyebrow">RISK • STRATEGY REIMAGINED</span>

        <h1>WATCH THE WORLD FALL.</h1>

        <div className={`viewer-battlefield ${elapsed >= 23 ? "viewer-ending" : ""}`}>
          <ViewerBattlefield elapsed={elapsed} />
          <div className="viewer-progress">
            <div
              className="viewer-progress-fill"
              style={{ width: `${(elapsed / 26) * 100}%` }}
            />
          </div>

          <span className="viewer-time">
            {elapsed}s / 26s
          </span>
        </div>

        <div className={`viewer-actions ${elapsed >= 23 ? "viewer-actions-ending" : ""}`}>
          <button onClick={replay} className="viewer-replay">
            ↻ Replay Preview
          </button>

          <button onClick={onLogin} className="viewer-login">
            Log In
          </button>

          <button
            onClick={onSignup}
            className={`viewer-signup ${elapsed >= 23 ? "viewer-signup-highlight" : ""}`}
         >
            Create Account →
         </button>
        </div>
      </div>
    </main>
  );
}
