
import { useMemo, useState, useEffect } from "react";
import { feature } from "topojson-client";
import {
  geoNaturalEarth1,
  geoPath,
  geoCentroid,
} from "d3-geo";
import worldData from "world-atlas/countries-110m.json";
import "./App.css";
import "./Scoreboard.css";

const MAP_COUNTRIES = {
  "710": 1,
  "156": 2,
  "818": 3,
  "276": 4,
  "643": 5,
  "398": 6,
  "724": 7,
  "840": 8,
  "496": 9,
  "300": 10,
};

const WIDTH = 1200;
const HEIGHT = 700;

export default function Battlefield({
  countries = [],
  players = [],
  currentPlayerIndex,
  round = 1,
  selectedCountryId,
  attackAnimation,
  onSelectCountry,
  moveMode = false,
  moveFromId,
  moveToId,
  onSelectMoveCountry,
    battleMessage,
  battleLog = [],
}) {
  const { shapes, projection, path } = useMemo(() => {
    const collection = feature(
      worldData,
      worldData.objects.countries
    );

    const projection = geoNaturalEarth1().fitExtent(
      [[10, 10], [WIDTH - 10, HEIGHT - 10]],
      collection
    );

    return {
      shapes: collection.features,
      projection,
      path: geoPath(projection),
    };
  }, []);

  const countriesById = Object.fromEntries(
    countries.map((country) => [country.id, country])
  );

  const neutralCountries = countries.filter(
    (country) => !country.ownerId
  );
 
  const [projectile, setProjectile] = useState(null);
const [impact, setImpact] = useState(null);

const countryCenters = useMemo(() => {
  const centers = {};

  Object.entries(MAP_COUNTRIES).forEach(([mapId, countryId]) => {
    const shape = shapes.find(
      (item) => String(item.id) === mapId
    );

    if (!shape) return;

    const center = projection(geoCentroid(shape));

    if (center && center.every(Number.isFinite)) {
      centers[countryId] = {
        x: center[0],
        y: center[1],
      };
    }
  });

  return centers;
}, [shapes, projection]);

useEffect(() => {
  if (!attackAnimation) return;

  const from = countryCenters[attackAnimation.from];
  const to = countryCenters[attackAnimation.to];

  if (!from || !to) return;

  const dx = to.x - from.x;
  const dy = to.y - from.y;

  // Calculate a curved flight path.
  const bend = Math.min(
    120,
    Math.max(35, Math.hypot(dx, dy) * 0.14)
  );

  const control = {
    x: (from.x + to.x) / 2,
    y: (from.y + to.y) / 2 - bend,
  };

  const flightPath =
    `M ${from.x} ${from.y} ` +
    `Q ${control.x} ${control.y} ${to.x} ${to.y}`;

  let impactTimer;
  let clearTimer;

  const animationFrame = requestAnimationFrame(() => {
    setProjectile({
      from,
      to,
      path: flightPath,
      id: attackAnimation.key || Date.now(),
    });

    setImpact(null);

    // Missile reaches its target after 2 seconds.
    impactTimer = setTimeout(() => {
      setProjectile(null);
      setImpact(to);
    }, 3550);

    clearTimer = setTimeout(() => {
      setImpact(null);
    }, 4350);
  });

  return () => {
    cancelAnimationFrame(animationFrame);
    clearTimeout(impactTimer);
    clearTimeout(clearTimer);
  };
}, [attackAnimation, countryCenters]);

  return (
    <div className="full-battlefield">
      <div className="war-room-sidebar">
    <div className="round-display">
  ROUND {round}
</div>
      <div className="player-scoreboard">
        <div className="scoreboard-title">
          <span className="eyebrow">WAR ROOM</span>
          <h3>Players</h3>
        </div>

        {players.map((player, index) => {
          const ownedCountries = countries.filter(
            (country) => country.ownerId === player.id
          );

          const totalSoldiers = ownedCountries.reduce(
            (total, country) => total + (country.soldiers || 0),
            0
          );

          const isEliminated = ownedCountries.length === 0;
          const isCurrentPlayer = index === currentPlayerIndex;

          return (
            <div
  className={`scoreboard-player ${
    isCurrentPlayer ? "scoreboard-player-active" : ""
  }`}
  key={player.id}
  style={
    isCurrentPlayer
      ? { "--active-player-color": player.color || "#ffffff" }
      : undefined
  }
>
              <div className="scoreboard-player-name">
                <span
                  className="scoreboard-dot"
                  style={{
                    backgroundColor: player.color || "#64748B",
                  }}
                />

                <span>{player.name}</span>
              </div>

              {isEliminated ? (
                <div className="scoreboard-eliminated">
                  Eliminated by {player.eliminatedBy || "Unknown"}
                </div>
              ) : (
                <div className="scoreboard-stats">
                  <span title="Countries controlled">
                    <span aria-hidden="true">🌍</span>
                    {ownedCountries.length}
                  </span>

                  <span title="Total soldiers">
                    <span aria-hidden="true">♟</span>
                    {totalSoldiers}
                  </span>
                </div>
              )}
            </div>
          );
        })}

               <div className="scoreboard-player neutral-score">
          <div className="scoreboard-player-name">
            <span className="scoreboard-dot neutral-dot" />
            <span>Neutral</span>
          </div>

          <div className="scoreboard-stats">
            <span title="Neutral countries">
              <span aria-hidden="true">🌍</span>
              {neutralCountries.length}
            </span>

            <span title="Neutral soldiers">
              <span aria-hidden="true">♟</span>
              {neutralCountries.reduce(
                (total, country) => total + (country.soldiers || 0),
                0
              )}
            </span>
          </div>
        </div>

        {/* Countries and Soldiers key INSIDE the scoreboard */}
        <div className="scoreboard-key">
          <span>🌍 Countries</span>
          <span>♟ Soldiers</span>
        </div>

      </div>

      <div className="battle-commentary separate-commentary">
     <h3>Battle Commentary</h3>
       <div className="commentary-content">
     <p className="commentary-latest" role="status">
    {battleMessage || "Select one of your territories to begin."}
  </p>

<div className="commentary-history">
  {battleLog
    .filter((entry) => entry !== battleMessage)
    .map((entry, index) => (
  <p key={`${entry}-${index}`}>
        <span className="commentary-bullet">•</span>
        {entry}
      </p>
    ))}
</div>
</div>
</div>
</div>

<div className="full-map">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="group"
          aria-label="Interactive Risk battlefield map"
          preserveAspectRatio="xMidYMid meet"
        >
     <defs>

  {/* Rocket exhaust gradient */}
  <linearGradient
    id="rocketExhaust"
    x1="0%"
    y1="0%"
    x2="100%"
    y2="0%"
  >
    <stop offset="0%" stopColor="#ff2600" stopOpacity="0.1" />
    <stop offset="40%" stopColor="#ff5a00" />
    <stop offset="75%" stopColor="#ffb52e" />
    <stop offset="100%" stopColor="#fffde7" />
  </linearGradient>

  {/* Intense missile glow */}
  <filter
    id="rocketGlow"
    x="-100%"
    y="-100%"
    width="300%"
    height="300%"
  >
    <feGaussianBlur stdDeviation="5" result="blur" />
    <feMerge>
      <feMergeNode in="blur" />
      <feMergeNode in="SourceGraphic" />
    </feMerge>
  </filter>

  {/* Soft smoke */}
  <filter
    id="rocketSmoke"
    x="-100%"
    y="-100%"
    width="300%"
    height="300%"
  >
    <feGaussianBlur stdDeviation="5" />
  </filter>

</defs>
          {shapes.map((shape, index) => {
            const gameId = MAP_COUNTRIES[String(shape.id)];
            const country = countriesById[gameId];

            const isSelected =
              country && country.id === Number(selectedCountryId);
              const isMoveFrom =
  moveMode && country && String(country.id) === String(moveFromId);

const isMoveTo =
  moveMode && country && String(country.id) === String(moveToId);

            return (
              <path
               key={`shape-${index}`}
                d={path(shape) || ""}
                fill={country?.color || "#263449"}
                stroke={
                 isMoveFrom
                 ? "#a29a5b"
                 : isMoveTo
                 ? "#a1d9af"
                 : isSelected
                 ? "#FFFFFF"
                 : "#718096"
              }
                strokeWidth={isMoveFrom || isMoveTo || isSelected ? 3 : 0.8}
                className={
                  country
                    ? "map-territory map-territory-playable"
                    : "map-territory"
                }
                role={country ? "button" : undefined}
                tabIndex={country ? 0 : undefined}
                aria-label={country?.name}
                onClick={() => {
                 if (!country) return;

                 if (moveMode) {
                 onSelectMoveCountry?.(country);
                 } else {
                  onSelectCountry?.(country);
                 }
                }}
                onKeyDown={(event) => {
                  if (
                    country &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    if (moveMode) {
                     onSelectMoveCountry?.(country);
                     } else {
                       onSelectCountry?.(country);
                     }
                  }
                }}
              />
            );
          })}

          {countries.map((country) => {
            const mapId = Object.keys(MAP_COUNTRIES).find(
              (key) => MAP_COUNTRIES[key] === country.id
            );

            const shape = shapes.find(
              (item) => String(item.id) === mapId
            );

            if (!shape) return null;

            const center = projection(geoCentroid(shape));

            if (!center || !center.every(Number.isFinite)) {
              return null;
            }

            return (
              <g
                key={`label-${country.id}`}
                className="map-country-label"
                transform={`translate(${center[0]}, ${center[1]})`}
                pointerEvents="none"
              >
                <text textAnchor="middle" y="-5">
                  {country.flag}
                </text>

                <text
                  textAnchor="middle"
                  y="13"
                  className="map-soldiers"
                >
                  {country.soldiers} ♟
                </text>
              </g>
            );
          })}
              

       {/* RTS MISSILE STRIKE */}
{projectile && (
  <g key={projectile.id} pointerEvents="none">

    {/* Launch ignition flash */}
    <circle
      cx={projectile.from.x}
      cy={projectile.from.y}
      r="4"
      fill="#fff4b0"
      filter="url(#rocketGlow)"
    >
      <animate
        attributeName="r"
        values="3;18;3"
        dur="0.4s"
        fill="freeze"
      />
      <animate
        attributeName="opacity"
        values="1;0.8;0"
        dur="0.4s"
        fill="freeze"
      />
    </circle>

    {/* Outer smoke trail */}
    <path
      d={projectile.path}
      pathLength="1"
      fill="none"
      stroke="#cbd5e1"
      strokeWidth="13"
      strokeLinecap="round"
      strokeDasharray="1"
      strokeDashoffset="1"
      opacity="0.35"
      filter="url(#rocketSmoke)"
    >
      <animate
        attributeName="stroke-dashoffset"
        from="1"
        to="0"
        dur="3.5s"
        fill="freeze"
      />
    </path>

    {/* Fiery orange missile trail */}
    <path
      d={projectile.path}
      pathLength="1"
      fill="none"
      stroke="#ff4a0a"
      strokeWidth="9"
      strokeLinecap="round"
      strokeDasharray="1"
      strokeDashoffset="1"
      filter="url(#rocketGlow)"
    >
      <animate
        attributeName="stroke-dashoffset"
        from="1"
        to="0"
        dur="2s"
        fill="freeze"
      />
      <animate
        attributeName="opacity"
        values="0;1;0.8;0"
        keyTimes="0;0.2;0.8;1"
        dur="2s"
        fill="freeze"
      />
    </path>

    {/* Bright inner trail */}
    <path
      d={projectile.path}
      pathLength="1"
      fill="none"
      stroke="#ffd27a"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="1"
      strokeDashoffset="1"
    >
      <animate
        attributeName="stroke-dashoffset"
        from="1"
        to="0"
        dur="2s"
        fill="freeze"
      />
    </path>

    {/* Moving missile */}
    <g filter="url(#rocketGlow)">
      <g>

        {/* Outer exhaust flame */}
        <path
          d="M -12 -3
             Q -27 -8 -40 0
             Q -27 8 -12 3 Z"
          fill="url(#rocketExhaust)"
        />

        {/* White-hot exhaust core */}
        <path
          d="M -12 -1.5
             Q -25 -3 -32 0
             Q -25 3 -12 1.5 Z"
          fill="#fffde7"
        />

        {/* Missile fins */}
        <path
          d="M -9 -3 L -16 -9 L -3 -5 Z"
          fill="#aebdca"
        />

        <path
          d="M -9 3 L -16 9 L -3 5 Z"
          fill="#aebdca"
        />

        {/* Missile body */}
        <path
          d="M -12 -3.5
             L 10 -3.5
             L 20 0
             L 10 3.5
             L -12 3.5 Z"
          fill="#e5e7eb"
          stroke="#ff8c32"
          strokeWidth="1"
        />

        {/* Bright nose */}
        <path
          d="M 10 -3.5 L 20 0 L 10 3.5 Z"
          fill="#fff4b0"
        />

        {/* Missile flight */}
        <animateMotion
          dur="2s"
          path={projectile.path}
          rotate="auto"
          fill="freeze"
          calcMode="linear"
        />

      </g>
    </g>

  </g>
)}

{/* RTS missile impact explosion */}
{impact && (
  <g
    transform={`translate(${impact.x}, ${impact.y})`}
    pointerEvents="none"
  >

    {/* Bright central explosion */}
    <circle r="5" fill="#fffde7" filter="url(#rocketGlow)">
      <animate
        attributeName="r"
        values="3;20;34"
        dur="0.65s"
        fill="freeze"
      />
      <animate
        attributeName="opacity"
        values="1;0.9;0"
        dur="0.65s"
        fill="freeze"
      />
    </circle>

    {/* Orange shockwave */}
    <circle
      r="6"
      fill="none"
      stroke="#ff6a00"
      strokeWidth="5"
    >
      <animate
        attributeName="r"
        values="5;22;38"
        dur="0.7s"
        fill="freeze"
      />
      <animate
        attributeName="opacity"
        values="1;0.7;0"
        dur="0.7s"
        fill="freeze"
      />
    </circle>

    {/* Outer blast ring */}
    <circle
      r="10"
      fill="none"
      stroke="#ffcc66"
      strokeWidth="2"
    >
      <animate
        attributeName="r"
        values="8;30;45"
        dur="0.8s"
        fill="freeze"
      />
      <animate
        attributeName="opacity"
        values="0.9;0.5;0"
        dur="0.8s"
        fill="freeze"
      />
    </circle>

  </g>
)}
        </svg>
      </div>
    </div>
    
  );
}
