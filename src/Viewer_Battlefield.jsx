
import { useMemo } from "react";
import { feature } from "topojson-client";
import {
  geoNaturalEarth1,
  geoPath,
  geoCentroid,
} from "d3-geo";
import worldData from "world-atlas/countries-110m.json";
import "./Viewer_Battlefield.css";

const MAP_COUNTRIES = {
  "710": 1,  // South Africa
  "156": 2,  // China
  "818": 3,  // Egypt
  "276": 4,  // Germany
  "643": 5,  // Russia
  "398": 6,  // Kazakhstan
  "724": 7,  // Spain
  "840": 8,  // USA
  "496": 9,  // Mongolia
  "300": 10, // Greece
};

const WIDTH = 1200;
const HEIGHT = 700;

const commanders = [
  { id: 1, name: "YOU", color: "#2878D0" },
  { id: 2, name: "AGGRESSIVE AI", color: "#D34C4C" },
  { id: 3, name: "DEFENSIVE AI", color: "#299B76" },
  { id: 4, name: "STRATEGIC AI", color: "#A477D1" },
];

const startingCountries = [
  { id: 1, name: "South Africa", flag: "🇿🇦", soldiers: 5, ownerId: 1 },
  { id: 2, name: "China", flag: "🇨🇳", soldiers: 9, ownerId: 2 },
  { id: 3, name: "Egypt", flag: "🇪🇬", soldiers: 7, ownerId: 3 },
  { id: 4, name: "Germany", flag: "🇩🇪", soldiers: 6, ownerId: 4 },
  { id: 5, name: "Russia", flag: "🇷🇺", soldiers: 8, ownerId: 2 },
  { id: 6, name: "Kazakhstan", flag: "🇰🇿", soldiers: 3, ownerId: 4 },
  { id: 7, name: "Spain", flag: "🇪🇸", soldiers: 4, ownerId: 1 },
  { id: 8, name: "USA", flag: "🇺🇸", soldiers: 9, ownerId: 3 },
  { id: 9, name: "Mongolia", flag: "🇲🇳", soldiers: 1, ownerId: 2 },
  { id: 10, name: "Greece", flag: "🇬🇷", soldiers: 2, ownerId: 4 },
];

function getBattleCommentary(elapsed) {
  if (elapsed >= 23) {
    return "THE WORLD AWAITS. ARE YOU READY TO CONQUER?";
  }

  if (elapsed < 4) {
    return "The battle for world domination begins...";
  }

  if (elapsed < 7) {
    return "Four commanders have entered the battlefield.";
  }

  if (elapsed < 11) {
    return "Round 2: Reinforcements deployed. Two soldiers per country!";
  }

  if (elapsed < 17) {
    return "Germany launches an attack on Spain! The dice are rolling...";
  }

  if (elapsed < 21) {
    return "Germany captures Spain and gains 2 bonus soldiers!";
  }

  return "The three AI commanders are preparing their next moves.";
}

export default function ViewerBattlefield({ elapsed = 0 }) {
  const { shapes, projection, path } = useMemo(() => {
    const collection = feature(
      worldData,
      worldData.objects.countries
    );

    const mapProjection = geoNaturalEarth1().fitExtent(
      [[10, 10], [WIDTH - 10, HEIGHT - 10]],
      collection
    );

    return {
      shapes: collection.features,
      projection: mapProjection,
      path: geoPath(mapProjection),
    };
  }, []);

  // Calculate the simulated country ownership and soldier counts.
  const countries = startingCountries.map((country) => {
    let soldiers = country.soldiers;
    let ownerId = country.ownerId;

    // Round 2 reinforcements.
    if (elapsed >= 7) {
      soldiers += 2;
    }

    // Germany captures Spain.
    if (elapsed >= 17 && country.id === 7) {
      const conquestReward = Math.max(
        2,
        Math.floor(country.soldiers / 2)
      );

      ownerId = 4;
      soldiers = 1 + conquestReward;
    }

    // Defensive AI captures Mongolia.
    if (elapsed >= 21 && country.id === 9) {
      ownerId = 3;
      soldiers = 2;
    }

    return {
      ...country,
      soldiers,
      ownerId,
    };
  });

  const countriesById = Object.fromEntries(
    countries.map((country) => [country.id, country])
  );

  // Preview event timing.
  const attackActive = elapsed >= 11 && elapsed < 17;
  const conquestComplete = elapsed >= 17;
  const aiTurn = elapsed >= 21;

  // Locate Germany and Spain on the map.
  const attackerShape = shapes.find(
    (shape) => String(shape.id) === "276"
  );

  const defenderShape = shapes.find(
    (shape) => String(shape.id) === "724"
  );

  const attackerCenter = attackerShape
    ? projection(geoCentroid(attackerShape))
    : null;

  const defenderCenter = defenderShape
    ? projection(geoCentroid(defenderShape))
    : null;

  const validAttackCenters =
    attackerCenter &&
    defenderCenter &&
    attackerCenter.every(Number.isFinite) &&
    defenderCenter.every(Number.isFinite);

  // Get the commentary for the current preview moment.
  const commentary = getBattleCommentary(elapsed);

  return (
    <div className="viewer-war-room">

      {/* COMMANDER INFORMATION */}
      <div className="viewer-commander-panel">
        {commanders.map((commander) => {
          const owned = countries.filter(
            (country) => country.ownerId === commander.id
          );

          const totalSoldiers = owned.reduce(
            (total, country) => total + country.soldiers,
            0
          );

          return (
            <div className="viewer-commander" key={commander.id}>
              <span
                className="viewer-commander-dot"
                style={{ backgroundColor: commander.color }}
              />

              <div>
                <strong>{commander.name}</strong>

                <span>
                  {owned.length} countries · {totalSoldiers} soldiers
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* BATTLEFIELD MAP CONTAINER */}
      <div className="viewer-map-container">

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="img"
          aria-label="Animated Risk battlefield preview"
          preserveAspectRatio="xMidYMid meet"
        >

          {/* WORLD COUNTRIES */}
          {shapes.map((shape) => {
            const gameId = MAP_COUNTRIES[String(shape.id)];
            const country = countriesById[gameId];

            const commander = country
              ? commanders.find(
                  (player) => player.id === country.ownerId
                )
              : null;

            return (
              <path
                key={shape.id}
                d={path(shape) || ""}
                fill={commander?.color || "#263449"}
                stroke="#8192A8"
                strokeWidth={country ? 2 : 0.8}
                className={
                  country
                    ? "viewer-map-territory"
                    : "viewer-map-land"
                }
              />
            );
          })}

          {/* COUNTRY FLAGS AND SOLDIERS */}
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
                key={country.id}
                transform={`translate(${center[0]}, ${center[1]})`}
                className="viewer-country-label"
                pointerEvents="none"
              >
                <text textAnchor="middle" y="-5">
                  {country.flag}
                </text>

                <text
                  textAnchor="middle"
                  y="15"
                  className="viewer-soldier-count"
                >
                  ♟ {country.soldiers}
                </text>
              </g>
            );
          })}

          {/* ATTACK LINE AND BATTLE PULSES */}
          {attackActive && validAttackCenters && (
            <>
              <line
                x1={attackerCenter[0]}
                y1={attackerCenter[1]}
                x2={defenderCenter[0]}
                y2={defenderCenter[1]}
                className="viewer-attack-line"
              />

              <circle
                cx={attackerCenter[0]}
                cy={attackerCenter[1]}
                r="35"
                className="viewer-attack-pulse"
              />

              <circle
                cx={defenderCenter[0]}
                cy={defenderCenter[1]}
                r="35"
                className="viewer-defend-pulse"
              />
            </>
          )}

          {/* MOVING SOLDIERS */}
          {attackActive && validAttackCenters && (
            <g className="viewer-moving-soldiers">
              {[0, 1, 2].map((soldier) => (
                <circle
                  key={soldier}
                  r="9"
                  fill="#FFD166"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                >
                  <animateMotion
                    dur={`${1.5 + soldier * 0.3}s`}
                    begin={`${soldier * 0.25}s`}
                    repeatCount="indefinite"
                    path={`M ${attackerCenter[0]} ${attackerCenter[1]} L ${defenderCenter[0]} ${defenderCenter[1]}`}
                  />
                </circle>
              ))}
            </g>
          )}

          {/* CONQUEST ANIMATION */}
          {conquestComplete && defenderCenter && (
            <circle
              cx={defenderCenter[0]}
              cy={defenderCenter[1]}
              r="40"
              className="viewer-conquest-pulse"
            />
          )}

          {/* AI ANNOUNCEMENT */}
          {aiTurn && (
            <text
              x="600"
              y="55"
              textAnchor="middle"
              className="viewer-ai-announcement"
            >
              AI COMMANDERS ARE MAKING THEIR MOVES
            </text>
          )}

        </svg>

        {/* DICE BATTLE */}
        {attackActive && (
          <div className="viewer-dice-battle">
            <h3>DICE BATTLE</h3>

            <div className="viewer-dice-groups">

              <div className="viewer-dice-side">
                <span>GERMANY · ATTACKER</span>

                <div className="viewer-dice-row">
                  {[6, 5, 3].map((value, index) => (
                    <div
                      className="viewer-die attacker-die"
                      key={`attacker-${index}`}
                      style={{ animationDelay: `${index * 0.15}s` }}
                    >
                      {value}
                    </div>
                  ))}
                </div>
              </div>

              <div className="viewer-dice-side">
                <span>SPAIN · DEFENDER</span>

                <div className="viewer-dice-row">
                  {[4, 3, 2].map((value, index) => (
                    <div
                      className="viewer-die defender-die"
                      key={`defender-${index}`}
                      style={{ animationDelay: `${index * 0.15}s` }}
                    >
                      {value}
                    </div>
                  ))}
                </div>
              </div>

            </div>

            <p>GERMANY WINS ALL THREE COMPARISONS</p>
          </div>
        )}

        {/* BATTLE COMMENTARY OVERLAY */}
        <div
          className="viewer-battle-status"
          role="status"
          aria-live="polite"
        >
          <span className="viewer-commentary-indicator" />

          <span>{commentary}</span>
        </div>

      </div>
    </div>
  );
}
