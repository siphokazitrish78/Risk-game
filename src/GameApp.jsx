import { useState, useEffect, useRef } from "react";
import "./App.css";
import "./leaderboard.css";
import "./styles/AI-Fallback.css";
import homepageImage from "./assets/risk-homepage.jpg";
import {
  Create_Game,
  resolveAttack,
  endTurn,
  updateGameStatus,
  deployAIReinforcements,
  deployReinforcements,
  moveSoldiers,
  getJavaScriptAIDecision,
} from "./GAME/Game_Engine.js";
import countries from "./GAME/Countries.js";
import Battlefield from "./Battlefield.jsx";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "./Firebase.js";
import { ref, set, get, runTransaction } from "firebase/database";

function App() {
  const [screen, setScreen] = useState("home");
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [difficulty, setDifficulty] = useState("Medium");
  const [selectedCountry, setSelectedCountry] = useState(null);
  const [game, setGame] = useState(null);
  const gameRef = useRef(game);
 const aiRequestInFlightRef = useRef(false);
 const pendingAiPlanRef = useRef({
  turnKey: null,
  actions: [],
});
const [aiPlanRefresh, setAiPlanRefresh] = useState(0);
const [aiRetryCount, setAiRetryCount] = useState(0);

const [useJavaScriptAI, setUseJavaScriptAI] = useState(false);
const [showAIFallbackPopup, setShowAIFallbackPopup] = useState(false);
const [aiFallbackReason, setAiFallbackReason] = useState("");

useEffect(() => {
  gameRef.current = game;
}, [game]);

  const [gameId, setGameId] = useState(null);
const [, setHasSavedGame] = useState(false);
  const [attackerCountryId, setAttackerCountryId] = useState(null);
  const [battleMessage, setBattleMessage] = useState("");
  const [battleLog, setBattleLog] = useState([]);
  const [defenderCountryId, setDefenderCountryId] = useState(null);
  const [attackAnimation, setAttackAnimation] = useState(null);
  const [battleInProgress, setBattleInProgress] = useState(false);
  const [playerName, setPlayerName] = useState("Player");
  const [fastForward, setFastForward] = useState(false);
 const [diceOutcome, setDiceOutcome] = useState(null);
 const [savedGames, setSavedGames] = useState([]);
 const [leaderboardEntries, setLeaderboardEntries] = useState([]);
 const [aiLeaderboardEntries, setAiLeaderboardEntries] = useState([]);
const [leaderboardLoading, setLeaderboardLoading] = useState(false);
const [leaderboardTab, setLeaderboardTab] = useState("humans");
const [moveMode, setMoveMode] = useState(false);
const [moveFromId, setMoveFromId] = useState("");
const [moveToId, setMoveToId] = useState("");
const [soldiersToMove, setSoldiersToMove] = useState(1);
// Fortify reinforcement allocation
const [fortifyMode, setFortifyMode] = useState(false);
const [fortifyCountryId, setFortifyCountryId] = useState("");
const [fortifyAmount, setFortifyAmount] = useState(1);
const [aiMovedTurnKey, setAiMovedTurnKey] = useState("");

// Automatically close dice results after 2 seconds.
useEffect(() => {
  if (!diceOutcome) return;

  const timer = setTimeout(() => {
    setDiceOutcome(null);
  }, 2000);

  return () => clearTimeout(timer);
}, [diceOutcome]);

useEffect(() => {
const unsubscribe = onAuthStateChanged(auth, async (user) => {
  if (user) {
    setScreen("home");

    setPlayerName(
      user.displayName ||
      user.email?.split("@")[0] ||
      "Player"
    );

    try {
      const savedGameRef = ref(db, `savedGames/${user.uid}`);
      const snapshot = await get(savedGameRef);

      setHasSavedGame(snapshot.exists());
    } catch (error) {
      console.error("Error checking saved game:", error);
      setHasSavedGame(false);
    }
  } else {
    setPlayerName("Player");
    setHasSavedGame(false);
    setScreen("viewer");
  }
});

  return unsubscribe;
}, [setHasSavedGame]);
// Load human and AI leaderboard statistics separately.
useEffect(() => {
  if (screen !== "leaderboard") return;

  let isActive = true;

  async function loadLeaderboard() {
    setLeaderboardLoading(true);

    try {
      const leaderboardRef = ref(db, "leaderboard");
      const snapshot = await get(leaderboardRef);

      if (!isActive) return;

      const data = snapshot.val() || {};

      // Keep older human leaderboard records compatible.
      const legacyHumanData = Object.fromEntries(
        Object.entries(data).filter(
          ([key]) => key !== "humans" && key !== "ai"
        )
      );

      const humanData = {
        ...legacyHumanData,
        ...(data.humans || {}),
      };

      const currentUid = auth.currentUser?.uid;
const aiData = currentUid ? data.ai?.[currentUid] || {} : {};

      const formatEntries = (source) =>
        Object.entries(source)
          .filter(([, player]) => player && typeof player === "object")
          .map(([id, player]) => ({
            uid: id,
            displayName: player.displayName || "Unknown Player",
            photoURL: player.photoURL || null,
            stats: {
              victoryPoints: Number(player.stats?.victoryPoints || 0),
              totalWins: Number(player.stats?.totalWins || 0),
              gamesPlayed: Number(player.stats?.gamesPlayed || 0),
              winRate: Number(player.stats?.winRate || 0),
            },
          }))
          .sort((a, b) =>
            b.stats.victoryPoints - a.stats.victoryPoints ||
            b.stats.totalWins - a.stats.totalWins ||
            b.stats.winRate - a.stats.winRate
          );

      setLeaderboardEntries(formatEntries(humanData));
      setAiLeaderboardEntries(formatEntries(aiData));

    } catch (error) {
      console.error("Unable to load leaderboard:", error);
    } finally {
      if (isActive) {
        setLeaderboardLoading(false);
      }
    }
  }

  loadLeaderboard();

  return () => {
    isActive = false;
  };
}, [screen]);

// Automatically record completed games in the leaderboard.
// Automatically record all four participants after a completed game.
useEffect(() => {
  if (!game?.gameOver || !gameId) return;

  const user = auth.currentUser;

  if (!user) {
    console.warn("Leaderboard results not saved: player is not logged in.");
    return;
  }

  const pointsByDifficulty = {
    Easy: 1,
    Medium: 2,
    Hard: 3,
  };

  const winnerId = game.winnerId;
  const points = pointsByDifficulty[difficulty] ?? 2;
  const completedAt = new Date().toISOString();

  // Record one participant's result using a duplicate-safe transaction.
  const recordParticipant = (
    participantRef,
    participantId,
    displayName,
    photoURL,
    type
  ) => {
    return runTransaction(participantRef, (currentData) => {
      const current = currentData || {};
      const completedGames = current.completedGames || {};

      // Never count the same game twice.
      if (completedGames[gameId]) {
        return;
      }

      const isWinner = winnerId === participantId;
      const previousStats = current.stats || {};

      const gamesPlayed =
        Number(previousStats.gamesPlayed || 0) + 1;

      const totalWins =
        Number(previousStats.totalWins || 0) +
        (isWinner ? 1 : 0);

      const victoryPoints =
        Number(previousStats.victoryPoints || 0) +
        (isWinner ? points : 0);

      const winRate = Number(
        ((totalWins / gamesPlayed) * 100).toFixed(1)
      );

      return {
        ...current,
        displayName,
        photoURL: photoURL || null,
        type,

        stats: {
          gamesPlayed,
          totalWins,
          victoryPoints,
          winRate,
        },

        completedGames: {
          ...completedGames,

          [gameId]: {
            result: isWinner ? "win" : "loss",
            difficulty,
            victoryPoints: isWinner ? points : 0,
            winnerId: winnerId || null,
            completedAt,
          },
        },
      };
    });
  };

  // Record the human player's statistics.
  const humanRecord = recordParticipant(
    ref(db, `leaderboard/humans/${user.uid}`),
    "human",
    user.displayName || playerName || "Player",
    user.photoURL,
    "human"
  );

  // Record statistics for all AI opponents.
const aiRecords = game.players
  .filter((player) => player.type === "ai")
  .map((npc) =>
    recordParticipant(
      ref(db, `leaderboard/ai/${user.uid}/${npc.id}`),
      npc.id,
      npc.name,
      null,
      "ai"
    )
  );

  Promise.all([humanRecord, ...aiRecords])
    .then(() => {
      console.log(
        "Human and NPC leaderboard statistics recorded successfully."
      );
    })
    .catch((error) => {
      console.error("Unable to update leaderboard:", error);
    });

}, [game, gameId, difficulty, playerName]);

function addCommentary(message) {
  setBattleMessage(message);
  setBattleLog((previousLog) => [message, ...previousLog].slice(0, 5));
}


  function startNewGame() {
    pendingAiPlanRef.current = {
  turnKey: null,
  actions: [],
};
   setShowAIFallbackPopup(false);
   setAiRetryCount(0);
   setUseJavaScriptAI(false);
   setAiFallbackReason("");

   setSelectedCountry(null);
   setGame(null);
   setAttackAnimation(null);
   setGameId(null);
   

  setAttackerCountryId(null);
  setDefenderCountryId(null);
  setBattleInProgress(false);
  setBattleMessage("");
  setBattleLog([]);
  setScreen("countries");
  setDiceOutcome(null);
}
function startBattle() {
  if (!selectedCountry) return;

  const newGameId = crypto.randomUUID();
  setGameId(newGameId);

 const createdGame = Create_Game(
  countries,
  selectedCountry.id,
  difficulty,
  playerName
);
  const newGame = {
    ...createdGame,
    turnsCompletedThisRound: 0,
  };

  const firstPlayer = newGame.players[newGame.currentPlayerIndex];

  setGame(newGame);
  setAttackAnimation(null);
  setAttackerCountryId(null);
  setDefenderCountryId(null);
  setBattleInProgress(false);
  setBattleLog([]);
  setBattleMessage(
    `${firstPlayer.name} was randomly selected to play first.`
  );
  setDiceOutcome(null);
  setScreen("game");
}
async function saveGame(isExiting = false) {
  const user = auth.currentUser;

  if (!user) {
    alert("Please log in before saving your game.");
    return false;
  }

  if (!game) {
    return false;
  }

  if (!gameId) {
  alert("Game ID is missing. Please start a new game.");
  return false;
}

  try {
    await set(
      ref(db, `savedGames/${user.uid}/games/${gameId}`),
      {
        gameState: game,
        difficulty,
        selectedCountry,
        savedAt: new Date().toISOString()
      }
    );

    setHasSavedGame(true);
if (!isExiting) {
  alert("Game saved successfully!");
}
return true;
  }
  catch (error) {
  console.error("Firebase save error:", error);

  alert(
    `Unable to save game: ${error.message}`
  );

  return false;
}
}

async function loadSavedGames() {
  const user = auth.currentUser;

  if (!user) {
    alert("Please log in to view your saved games.");
    return;
  }

  try {
    const gamesRef = ref(db, `savedGames/${user.uid}/games`);
    const snapshot = await get(gamesRef);

    if (snapshot.exists()) {
      const gamesData = snapshot.val();

   const gamesList = Object.entries(gamesData)
  .map(([id, data]) => ({
    id,
    ...data
  }))
  .sort(
    (a, b) =>
      new Date(b.savedAt).getTime() -
      new Date(a.savedAt).getTime()
  );

setSavedGames(gamesList);
      setHasSavedGame(gamesList.length > 0);

    } else {
      setSavedGames([]);
        setHasSavedGame(false);
    }
  } catch (error) {
    console.error("Error loading saved games:", error);
    
  }
}


async function continueSavedGame(selectedGameId) {
  pendingAiPlanRef.current = {
  turnKey: null,
  actions: [],
};
  const user = auth.currentUser;

  if (!user) {
    alert("Please log in to continue your War Session.");
    return;
  }

  try {
    const gameRef = ref(
      db,
      `savedGames/${user.uid}/games/${selectedGameId}`
    );

    const snapshot = await get(gameRef);

    if (!snapshot.exists()) {
      alert("This War Session could not be found.");
      return;
    }

    const savedData = snapshot.val();

    if (!savedData.gameState) {
      alert("This War Session is incomplete.");
      return;
    }

    setGameId(selectedGameId);
    setAiRetryCount(0);
    setGame(savedData.gameState);
    setDifficulty(savedData.difficulty || "Medium");
    setSelectedCountry(savedData.selectedCountry);

    setAttackerCountryId(null);
    setDefenderCountryId(null);
    setBattleInProgress(false);
    setDiceOutcome(null);
    setBattleLog([]);
    setBattleMessage("Your War Session has been restored.");

    setScreen("game");

  } catch (error) {
    console.error("Error continuing War Session:", error);
    alert(`Unable to continue this War Session: ${error.message}`);
  }
}

async function deleteSavedGame(selectedGameId) {
  const user = auth.currentUser;

  if (!user) {
    alert("Please log in to manage your War Sessions.");
    return;
  }

  const confirmed = window.confirm(
    "Are you sure you want to permanently delete this War Session?"
  );

  if (!confirmed) return;

  try {
    const gameRef = ref(
      db,
      `savedGames/${user.uid}/games/${selectedGameId}`
    );

    await set(gameRef, null);

    setSavedGames((previousGames) =>
      previousGames.filter(
        (savedGame) => savedGame.id !== selectedGameId
      )
    );

    setHasSavedGame(savedGames.length > 1);

    alert("War Session deleted successfully.");

  } catch (error) {
    console.error("Error deleting War Session:", error);
    alert(`Unable to delete this War Session: ${error.message}`);
  }
}

async function handleSaveAndExit() {
  const saved = await saveGame(true);

  if (saved) {
    setAttackerCountryId(null);
    setDefenderCountryId(null);
    setBattleInProgress(false);
    setDiceOutcome(null);
    setScreen("home");

    alert("Game saved successfully. You have exited the War Room.");
  }
}


function handleMapCountryClick(country) {
  if (!game || game.gameOver) return;

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") {
    addCommentary(
      `It is ${currentPlayer?.name ?? "another player's"} turn. Please wait.`
    );
    return;
  }

  // Reinforcements must be allocated before attacking.
  if ((currentPlayer.reinforcementPool ?? 0) > 0) {
    addCommentary(
      "You must allocate all your reinforcement soldiers using Fortify before attacking."
    );
    return;
  }

  // Select one of your own countries as the attacker.
  if (country.ownerId === currentPlayer.id) {
    if (country.soldiers < 2) {
      addCommentary(
        `${country.name} needs at least 2 soldiers to attack.`
      );
      return;
    }

    setAttackerCountryId(country.id);
    setDefenderCountryId(null);
    setBattleInProgress(false);

    addCommentary(
      `${country.name} selected. Now select an enemy or neutral country to attack.`
    );
    return;
  }

  // An attacking country must be selected first.
  if (attackerCountryId === null) {
    addCommentary("Select one of your own countries first.");
    return;
  }

  const attacker = game.countries.find(
    (item) => String(item.id) === String(attackerCountryId)
  );

  if (!attacker || attacker.soldiers < 2) {
    addCommentary("Your selected attacking country cannot attack.");
    return;
  }

  // Capture neutral countries automatically.
  if (country.ownerId === null || country.ownerId === undefined) {
    try {
      const capturedGame = resolveAttack(
        game,
        attacker.id,
        country.id
      );

      const statusGame = updateGameStatus(
        capturedGame,
        capturedGame.countries,
        currentPlayer.id
      );

      setGame(statusGame);
      setAttackerCountryId(null);
      setDefenderCountryId(null);
      setBattleInProgress(false);

      addCommentary(
        `${currentPlayer.name} automatically captured ${country.name}!`
      );
    } catch (error) {
      addCommentary(
        error instanceof Error ? error.message : "Neutral capture failed."
      );
    }

    return;
  }

  // Select an enemy country to begin a dice battle.
  setDefenderCountryId(country.id);
  setBattleInProgress(true);

  addCommentary(
    `${attacker.name} is ready to attack ${country.name}. Roll the dice to begin the battle.`
  );
}


function handleSelectMoveCountry(country) {
  if (!game || game.gameOver || !moveMode) return;

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") return;

  // Only select countries belonging to the current player.
  if (country.ownerId !== currentPlayer.id) {
    addCommentary("You can only move soldiers between your own countries.");
    return;
  }

  // First selection: choose the source country.
  if (!moveFromId) {
    if (country.soldiers < 2) {
      addCommentary("This country needs at least 2 soldiers to move troops.");
      return;
    }

    setMoveFromId(country.id);
    addCommentary(`${country.name} selected as the source country.`);
    return;
  }

  // Prevent selecting the same country twice.
  if (String(country.id) === String(moveFromId)) {
    addCommentary("Choose a different destination country.");
    return;
  }

  // Second selection: choose the destination country.
  setMoveToId(country.id);
  addCommentary(`${country.name} selected as the destination country.`);
}
function handleMoveSoldiers() {
  if (!game || !moveFromId || !moveToId) {
    addCommentary("Select both a source and destination country.");
    return;
  }

  if (moveFromId === moveToId) {
    addCommentary("Choose two different countries.");
    return;
  }

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") return;

  const source = game.countries.find(
    (country) => String(country.id) === String(moveFromId)
  );

  const destination = game.countries.find(
    (country) => String(country.id) === String(moveToId)
  );

  const amount = Number(soldiersToMove);

  if (
    !source ||
    !destination ||
    source.ownerId !== currentPlayer.id ||
    destination.ownerId !== currentPlayer.id
  ) {
    addCommentary("You can only move soldiers between your own countries.");
    return;
  }

  if (
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount >= source.soldiers
  ) {
    addCommentary("You must leave at least 1 soldier in the source country.");
    return;
  }

try {
  const updatedGame = moveSoldiers(
    game,
    source.id,
    destination.id,
    amount
  );

  setGame(updatedGame);
} catch (error) {
  addCommentary(
    error instanceof Error
      ? error.message
      : "Unable to move soldiers."
  );
  return;
}


addCommentary(
  `${amount} soldier(s) moved from ${source.name} to ${destination.name}.`
);

setMoveMode(false);
setMoveFromId("");
setMoveToId("");
setSoldiersToMove(1);
}

function handleFortify() {
  if (!game || game.gameOver) return;

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") {
    return;
  }

  const amount = Number(fortifyAmount);

  if (!fortifyCountryId) {
    addCommentary("Please select a country to reinforce.");
    return;
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    addCommentary("Enter a valid number of soldiers.");
    return;
  }

  try {
    const updatedGame = deployReinforcements(
      game,
      fortifyCountryId,
      amount
    );

    setGame(updatedGame);

    const country = updatedGame.countries.find(
      (item) => String(item.id) === String(fortifyCountryId)
    );

    const remaining = updatedGame.players[
      updatedGame.currentPlayerIndex
    ].reinforcementPool;

    addCommentary(
      `${amount} reinforcement soldier(s) allocated to ${country.name}. ${remaining} soldier(s) remaining.`
    );

    setFortifyAmount(1);

    if (remaining === 0) {
      setFortifyMode(false);
      setFortifyCountryId("");
      addCommentary("All reinforcements allocated. You may now attack or end your turn.");
    }
  } catch (error) {
    addCommentary(
      error instanceof Error
        ? error.message
        : "Unable to allocate reinforcements."
    );
  }
}

function handleRollDice() {
  if (!game || game.gameOver) return;

  if (!battleInProgress || defenderCountryId === null) {
    addCommentary("Select an enemy country before rolling the dice.");
    return;
  }

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") {
    addCommentary("It is not your turn.");
    return;
  }

   const attacker = game.countries.find(
    (country) => country.id === attackerCountryId
  );

  const defender = game.countries.find(
    (country) => country.id === defenderCountryId
  );

  if (!attacker || !defender) {
    addCommentary("The attacking or defending country could not be found.");
    return;
  }

   if (
    defender.ownerId === null ||
    defender.ownerId === undefined
  ) {
    addCommentary(
      "Neutral countries are captured automatically. No dice are needed."
    );
    return;
  }

    try {
const updatedGame = resolveAttack(
  game,
  attacker.id,
  defender.id
);

// Trigger missile for human attacks.
if (updatedGame.lastBattle && !updatedGame.lastBattle.neutralCapture) {
  setAttackAnimation({
    from: attacker.id,
    to: defender.id,
    key: Date.now(),
  });
}

  const gameWithStatus = updateGameStatus(
  game,
  updatedGame.countries,
  "human",
  updatedGame.players
);
    setGame(gameWithStatus);

    const battle = updatedGame.lastBattle;

    
  // Display the actual dice returned by resolveAttack().
  if (battle && !battle.neutralCapture) {
    setDiceOutcome({
      attacker: battle.attackerRolls ?? [],
      defender: battle.defenceRolls ?? [],
      attackerName: attacker.name,
      defenderName: defender.name,
    });

  
  }


     if (battle?.conquered) {
  addCommentary(
    `${defender.name} has been conquered! ` +
    `You received ${battle.conquestBonus ?? Math.max(
      2,
      Math.floor(defender.soldiers / 2)
    )} extra soldiers.`
  );
} else {
  addCommentary(
    `Battle complete. Your losses: ${battle?.attackerLosses ?? 0}. ` +
    `Enemy losses: ${battle?.defenderLosses ?? 0}.`
  );
}

    setAttackerCountryId(null);
    setDefenderCountryId(null);
    setBattleInProgress(false);
  } catch (error) {
    addCommentary(
      error instanceof Error ? error.message : "The attack failed."
    );
  }
}

// Stopping an attack also ends the human player's turn.

function handleStopAttack() {
  if (!game || game.gameOver) return;

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") return;

 const nextGame = endTurn(game);

// Reset Fast Forward only when a new round begins.
if (nextGame.round > game.round) {
  setFastForward(false);
}

setGame(nextGame);
  setAttackerCountryId(null);
  setDefenderCountryId(null);
  setBattleInProgress(false);

  const nextPlayer = nextGame.players[nextGame.currentPlayerIndex];
    if (nextGame.round > game.round) {
    addCommentary(
      `You ended your turn. Round ${nextGame.round} begins. ` +
      `${nextPlayer?.name ?? "The next player"} plays first.`
    );
  } else {
    addCommentary(
      `You ended your turn. ${nextPlayer?.name ?? "The next player"} plays now.`
    );
  }
}



// Automatically process AI turns.
useEffect(() => {
  if (
    screen !== "game" ||
    !game ||
    game.gameOver ||
    showAIFallbackPopup
  ) return;

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "ai") return;
const discardAiPlanAndRefresh = (message) => {
  console.warn("[Risk AI] Action plan discarded:", {
    reason: message,
    nextAction: pendingAiPlanRef.current.actions[0],
    remainingActions: pendingAiPlanRef.current.actions.map(
      (item) => item.action
    ),
    currentPlayer: currentPlayer.name,
    round: game.round,
  });

  pendingAiPlanRef.current = {
    turnKey: null,
    actions: [],
  };

  if (message) {
    addCommentary(message);
  }

  setAiPlanRefresh((previous) => previous + 1);
};

  const turnKey = `${game.round}-${currentPlayer.id}-${game.currentPlayerIndex}`;
  const canMove = aiMovedTurnKey !== turnKey;

  // Check whether this NPC still owns the active turn.
const isStillThisAiTurn = () => {
  const latestGame = gameRef.current;

  if (
  !latestGame ||
  latestGame.gameOver ||
  latestGame !== game
) {
  return false;
}

  const latestPlayer =
    latestGame.players[latestGame.currentPlayerIndex];

  return (
    latestGame.round === game.round &&
    latestGame.currentPlayerIndex === game.currentPlayerIndex &&
    latestPlayer?.id === currentPlayer.id &&
    latestPlayer?.type === "ai"
  );
};

  const timer = setTimeout(async () => {

  if (aiRequestInFlightRef.current) return;

  aiRequestInFlightRef.current = true;

  try {
     
    // Use JavaScript reinforcement allocation only when Gemini
// has exhausted its confirmed daily quota.
if (
  useJavaScriptAI &&
  (currentPlayer.reinforcementPool ?? 0) > 0
) {
  if (!isStillThisAiTurn()) return;

  const reinforcedGame = deployAIReinforcements(
    game,
    currentPlayer.id
  );

  setGame(reinforcedGame);

  const allocations =
    reinforcedGame.lastReinforcement?.allocation ?? [];

  const allocationSummary = allocations
    .map(({ countryId, amount }) => {
      const country = game.countries.find(
        (item) => String(item.id) === String(countryId)
      );

      return `${country?.name ?? "Unknown country"} (+${amount})`;
    })
    .join(", ");

  addCommentary(
    `${currentPlayer.name} allocated reinforcements: ${allocationSummary}.`
  );

  return;
}
      
// 2. Get the next strategic action.
let decision;

if (useJavaScriptAI) {
  // Clear any Gemini plan when JavaScript fallback is active.
  pendingAiPlanRef.current = {
    turnKey: null,
    actions: [],
  };

  decision = getJavaScriptAIDecision(
    game,
    currentPlayer.id,
    canMove,
    difficulty
  );

} else if (
  pendingAiPlanRef.current.turnKey === turnKey &&
  pendingAiPlanRef.current.actions.length > 0
) {
  // Check whether the next planned action is still legal.
  const nextAction = pendingAiPlanRef.current.actions[0];

  let actionIsValid = false;

  if (nextAction.action === "reinforce") {
    const allocations = nextAction.allocations;

    actionIsValid =
      (currentPlayer.reinforcementPool ?? 0) > 0 &&
      Array.isArray(allocations) &&
      allocations.length > 0 &&
      allocations.every((item) => {
        const country = game.countries.find(
          (c) => String(c.id) === String(item.countryId)
        );

        return (
          country &&
          String(country.ownerId) === String(currentPlayer.id) &&
          Number.isInteger(item.amount) &&
          item.amount > 0
        );
      }) &&
      allocations.reduce((total, item) => total + item.amount, 0) ===
        currentPlayer.reinforcementPool;
  }

  if (nextAction.action === "move_soldiers") {
    const source = game.countries.find(
      (c) => String(c.id) === String(nextAction.sourceCountryId)
    );

    const destination = game.countries.find(
      (c) => String(c.id) === String(nextAction.destinationCountryId)
    );

    actionIsValid =
      canMove &&
      source &&
      destination &&
      String(source.id) !== String(destination.id) &&
      String(source.ownerId) === String(currentPlayer.id) &&
      String(destination.ownerId) === String(currentPlayer.id) &&
      Number.isInteger(nextAction.amount) &&
      nextAction.amount > 0 &&
      nextAction.amount < source.soldiers;
  }

  if (nextAction.action === "attack") {
    const attacker = game.countries.find(
      (c) => String(c.id) === String(nextAction.attackerCountryId)
    );

    const defender = game.countries.find(
      (c) => String(c.id) === String(nextAction.defenderCountryId)
    );

    const isNeutral =
      defender &&
      (defender.ownerId === null || defender.ownerId === undefined);

    const neutralAllowed =
      (currentPlayer.neutralCapturesThisRound ?? 0) < 1;

    actionIsValid =
      attacker &&
      attacker.soldiers >= 2 &&
      String(attacker.ownerId) === String(currentPlayer.id) &&
      defender &&
      String(defender.ownerId) !== String(currentPlayer.id) &&
      (!isNeutral || neutralAllowed) &&
      (currentPlayer.reinforcementPool ?? 0) === 0;
  }

  if (nextAction.action === "end_turn") {
    actionIsValid = (currentPlayer.reinforcementPool ?? 0) === 0;
  }

  if (!actionIsValid) {
    discardAiPlanAndRefresh(
      `${currentPlayer.name} is reconsidering its remaining actions.`
    );
    return;
  }

  // Execute the next validated action.
  decision = pendingAiPlanRef.current.actions.shift();

} else {
  // No actions remain. Request a new plan from Gemini.
  pendingAiPlanRef.current = {
    turnKey: null,
    actions: [],
  };

  // Give Gemini a maximum of 15 seconds to make a decision.
const geminiController = new AbortController();

const geminiTimeoutId = setTimeout(() => {
  geminiController.abort();
}, 15000);

const geminiStartedAt = performance.now();

let response;
let workerResult;

try {
  response = await fetch(
    "https://risk-game-ai.siphokazitrish78.workers.dev/",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      signal: geminiController.signal,
      body: JSON.stringify({
        game,
        playerId: currentPlayer.id,
        canMove,
        difficulty,
      }),
    }
  );

  workerResult = await response.json();

} catch (error) {

  if (error.name === "AbortError") {
   const timeoutError = new Error(
  "Gemini decision timed out after 15 seconds.",
  { cause: error }
);
    timeoutError.code = "GEMINI_DECISION_TIMEOUT";
    throw timeoutError;
  }

  if (error instanceof SyntaxError) {
    throw new Error(
  "The AI service returned an invalid response.",
  { cause: error }
);
  }

  throw error;

} finally {
  clearTimeout(geminiTimeoutId);
}

console.log(
  "[Risk AI] Gemini response time:",
  ((performance.now() - geminiStartedAt) / 1000).toFixed(2),
  "seconds"
);

  // Only activate JavaScript for confirmed daily quota exhaustion.
  if (
    workerResult.code === "GEMINI_DAILY_QUOTA_EXHAUSTED" &&
    workerResult.fallbackToJavaScript === true
  ) {
    const quotaError = new Error(
      "Gemini daily quota has been exhausted."
    );

    quotaError.code = "GEMINI_DAILY_QUOTA_EXHAUSTED";
    throw quotaError;
  }

  if (!response.ok) {
    const apiError = new Error(
      workerResult.details ||
      workerResult.error ||
      `AI service error: ${response.status}`
    );

    apiError.status = response.status;
    apiError.code = workerResult.code || null;

    throw apiError;
  }

  // Support both the new action-plan response and the old response.
  const receivedActions = Array.isArray(workerResult.actions)
    ? workerResult.actions
    : [workerResult];
console.log(
  "[Risk AI] Planned actions:",
  receivedActions.map((item) => item.action)
);
  if (
    receivedActions.length === 0 ||
    !receivedActions[0]?.action
  ) {
    throw new Error("Gemini returned an invalid action plan.");
  }

  // Execute the first action now and store the remaining actions.
  decision = receivedActions[0];

  pendingAiPlanRef.current = {
    turnKey,
    actions: receivedActions.slice(1),
  };

  setAiRetryCount(0);
}

      // Stop if the NPC's turn has changed while Gemini was responding.
      if (!isStillThisAiTurn()) return;

      // Apply Gemini's reinforcement allocation.
if (decision.action === "reinforce") {
  if ((currentPlayer.reinforcementPool ?? 0) <= 0) {
    throw new Error(
      "Gemini attempted to allocate reinforcements when none were available."
    );
  }

  if (!Array.isArray(decision.allocations)) {
    throw new Error("Gemini returned invalid reinforcement allocations.");
  }

  const reinforcedGame = deployAIReinforcements(
    game,
    currentPlayer.id,
    decision.allocations
  );

  setGame(reinforcedGame);

  const allocations =
    reinforcedGame.lastReinforcement?.allocation ?? [];

  const allocationSummary = allocations
    .map(({ countryId, amount }) => {
      const country = game.countries.find(
        (item) => String(item.id) === String(countryId)
      );

      return `${country?.name ?? "Unknown country"} (+${amount})`;
    })
    .join(", ");

  addCommentary(
  `${currentPlayer.name} allocated reinforcements: ${allocationSummary}.`
);

  return;
}

      // 3. Move soldiers between owned countries.
      // 3. Move soldiers between owned countries.
if (decision.action === "move_soldiers") {
  if (!canMove) {
    throw new Error("NPC has already moved soldiers this turn.");
  }

  const sourceCountry = game.countries.find(
    (country) =>
      String(country.id) === String(decision.sourceCountryId)
  );

  const destinationCountry = game.countries.find(
    (country) =>
      String(country.id) === String(decision.destinationCountryId)
  );

  const movedGame = moveSoldiers(
    game,
    decision.sourceCountryId,
    decision.destinationCountryId,
    decision.amount
  );

  setAiMovedTurnKey(turnKey);
  setGame(movedGame);

  addCommentary(
    `${currentPlayer.name} moved ${decision.amount} ` +
    `soldier${decision.amount === 1 ? "" : "s"} ` +
    `from ${sourceCountry?.name ?? "Unknown country"} ` +
    `to ${destinationCountry?.name ?? "Unknown country"}.`
  );

  return;
}
      

      // 4. End the turn only when the AI chooses to do so.
      if (decision.action === "end_turn") {
        const statusGame = updateGameStatus(game, game.countries);

        if (statusGame.gameOver) {
          setGame(statusGame);
          return;
        }

        pendingAiPlanRef.current = {
  turnKey: null,
  actions: [],
};

       const nextGame = endTurn(statusGame);

  // Reset Fast Forward only when the round advances.
if (nextGame.round > game.round) {
  setFastForward(false);
}

setGame(nextGame);

addCommentary(
  `${currentPlayer.name} ended their turn.`
);

        return;
      }

      // 5. Validate and resolve an attack.
      if (decision.action !== "attack") {
        throw new Error("The AI returned an unsupported action.");
      }

      const attacker = game.countries.find(
        (country) =>
          String(country.id) === String(decision.attackerCountryId) &&
          country.ownerId === currentPlayer.id &&
          country.soldiers >= 2
      );

      const neutralAllowed =
        (currentPlayer.neutralCapturesThisRound ?? 0) < 1;

      const defender = game.countries.find((country) => {
        if (String(country.id) !== String(decision.defenderCountryId)) {
          return false;
        }

        const isNeutral =
          country.ownerId === null ||
          country.ownerId === undefined;

        if (isNeutral) return neutralAllowed;

        return country.ownerId !== currentPlayer.id;
      });

      if (!attacker || !defender) {
        throw new Error("The AI selected an invalid attack.");
      }

  
      const attackedGame = resolveAttack(
        game,
        attacker.id,
        defender.id
      );

      const battle = attackedGame.lastBattle;

      if (!battle) {
        throw new Error("No battle result was returned.");
      }

      const statusGame = updateGameStatus(
  game,
  attackedGame.countries,
  currentPlayer.id,
  attackedGame.players
);
let commentary;

if (!battle.neutralCapture) {

  // Show missile only during actual battles.
  setAttackAnimation({
    from: attacker.id,
    to: defender.id,
    key: Date.now(),
  });

  // Display dice results.
  setDiceOutcome({
    attacker: battle.attackerRolls ?? [],
    defender: battle.defenceRolls ?? [],
    attackerName: attacker.name,
    defenderName: defender.name,
  });

  // Generate battle commentary.
  const attackerRolls = battle.attackerRolls ?? [];
  const defenderRolls = battle.defenceRolls ?? [];

  commentary =
    `${currentPlayer.name}: ${attacker.name} attacked ${defender.name}. ` +
    `Attack dice: [${attackerRolls.join(", ")}]. ` +
    `Defence dice: [${defenderRolls.join(", ")}]. ` +
    `${currentPlayer.name} lost ${battle.attackerLosses ?? 0} soldier(s); ` +
    `the defender lost ${battle.defenderLosses ?? 0} soldier(s).`;

  if (battle.conquered) {
    commentary += ` ${currentPlayer.name} conquered ${defender.name}!`;
  }

} else {

  // Neutral captures happen automatically without a missile.
  commentary =
    `${currentPlayer.name} automatically captured ${defender.name}!`;

}
      

      // Ask Gemini to comment on the completed battle.
const requestBattleCommentary = async () => {
  // Do not call Gemini when JavaScript fallback is active.
if (
  useJavaScriptAI ||
  battle.neutralCapture ||
  fastForward
) return;

  try {
    const response = await fetch(
      "https://risk-game-ai.siphokazitrish78.workers.dev/",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          mode: "battle_commentary",
          game,
          playerId: currentPlayer.id,
          battle: {
            npcName: currentPlayer.name,
            attackerName: attacker.name,
            defenderName: defender.name,
            neutralCapture: Boolean(battle.neutralCapture),
            conquered: Boolean(battle.conquered),
            attackerLosses: battle.attackerLosses ?? 0,
            defenderLosses: battle.defenderLosses ?? 0,
            attackerRolls: battle.attackerRolls ?? [],
            defenderRolls: battle.defenceRolls ?? [],
          },
        }),
      }
    );

    if (!response.ok) return;

    const result = await response.json();

    if (
      typeof result.commentary !== "string" ||
      !result.commentary.trim()
    ) {
      return;
    }

    const latestGame = gameRef.current;
      latestGame?.players?.[latestGame.currentPlayerIndex];

    // Do not display commentary from an NPC whose turn has ended.
   if (latestGame?.round === game.round) {
  addCommentary(result.commentary.trim());
}

  } catch (error) {
    // Commentary errors must never interrupt gameplay.
    console.warn("Gemini battle commentary unavailable:", error);
  }
};

      if (statusGame.gameOver) {
        const winner = statusGame.players.find(
          (player) => player.id === statusGame.winnerId
        );

        commentary += ` ${
          winner?.name ?? currentPlayer.name
        } wins the game!`;

        setGame(statusGame);
        addCommentary(commentary);
        await requestBattleCommentary();
        return;
      }

      // Keep the same NPC turn active so it can make another decision.
      setGame(statusGame);
      addCommentary(commentary);
      await requestBattleCommentary();

} catch (error) {
  // Ignore errors if the NPC's turn has already changed.
  if (!isStillThisAiTurn()) return;

  
const errorMessage =
  error instanceof Error
    ? error.message
    : String(error);

const errorDetails = (
  `${error.code ?? ""} ${errorMessage} ${error.details ?? ""}`
).toLowerCase();

// Identify recognised Gemini failures.
const isDailyQuota =
  error.code === "GEMINI_DAILY_QUOTA_EXHAUSTED";

const isDecisionTimeout =
  error.code === "GEMINI_DECISION_TIMEOUT";

const isHighDemand =
  errorDetails.includes("high demand") ||
  errorDetails.includes("overloaded") ||
  errorDetails.includes("model is currently experiencing high demand");

// Identify network and temporary server errors.
const isNetworkError = error instanceof TypeError;

const retryableStatuses = [
  408, 425, 429, 500, 502, 503, 504
];

const isTemporaryError =
  isNetworkError ||
  retryableStatuses.includes(Number(error.status));

// Give network/server errors ONE retry.
if (
  !useJavaScriptAI &&
  isTemporaryError &&
  aiRetryCount < 1
) {
  setAiRetryCount((previous) => previous + 1);

  addCommentary(
    `${currentPlayer.name} is waiting for Gemini AI to recover. ` +
    "Retry 1 of 1."
  );

  return;
}

// Activate JavaScript AI if Gemini still fails.
if (
  !useJavaScriptAI &&
  (
    isDailyQuota ||
    isDecisionTimeout ||
    isHighDemand ||
    isTemporaryError
  )
) {
  let reason;

  if (isDailyQuota) {
    reason = "Gemini AI has reached its free daily usage limit.";
  } else if (isHighDemand) {
    reason = "Gemini AI is experiencing high demand.";
  } else if (isDecisionTimeout) {
    reason = "Gemini AI did not respond within 15 seconds.";
  } else if (isNetworkError) {
    reason = "Gemini AI could not connect to its server.";
  } else {
    reason = "Gemini AI service is temporarily unavailable.";
  }

  setUseJavaScriptAI(true);
  setAiFallbackReason(reason);
  setShowAIFallbackPopup(true);
  setAiRetryCount(0);

  pendingAiPlanRef.current = {
    turnKey: null,
    actions: [],
  };

  addCommentary(
    `${reason} The built-in JavaScript AI has taken over. ` +
    "Your game progress has been preserved."
  );

  return;
}

// Report errors that do not match recognised conditions.
addCommentary(
  `Gemini AI encountered an error: ${errorMessage}. ` +
  "Please check the AI service configuration."
);

} finally {
  aiRequestInFlightRef.current = false;
}

},aiRetryCount > 0
  ? 1500
  : fastForward
    ? 100
    : 3000
);

  return () => clearTimeout(timer);

}, [
  game,
  screen,
  fastForward,
  aiMovedTurnKey,
  difficulty,
  useJavaScriptAI,
   aiRetryCount,
  showAIFallbackPopup,
  aiPlanRefresh
]);
const activeLeaderboardEntries =
  leaderboardTab === "humans"
    ? leaderboardEntries
    : aiLeaderboardEntries;

  return (
    <div className="app">
     <header className="topbar">

  {screen === "game" ? (
    <>
      {/* War Room navigation */}
      <div className="game-brand-group">
      <div className="home-menu-container">
        <button
          className="home-menu-trigger"
          onClick={() => setNavMenuOpen((previous) => !previous)}
          aria-label="Open navigation menu"
          aria-expanded={navMenuOpen}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="34"
            height="34"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 3 1.5 12h3v9h6v-6h3v6h6v-9h3L12 3z" />
          </svg>
        </button>

        {navMenuOpen && (
          <div className="home-dropdown">
            <button onClick={() => {
              setScreen("home");
              setNavMenuOpen(false);
            }}>
              Home
            </button>

            <button onClick={() => {
              startNewGame();
              setNavMenuOpen(false);
            }}>
              New Game
            </button>

            <button onClick={async () => {
              await loadSavedGames();
              setScreen("savedGames");
              setNavMenuOpen(false);
            }}>
              War Sessions
            </button>
            <button
  type="button"
  onClick={() => {
    handleSaveAndExit();
    setNavMenuOpen(false);
  }}
>
  ↩ Save & Exit
</button>
          </div>
        )}
      </div>

      {/* Keep the existing logo position */}
      <button className="brand" onClick={() => setScreen("home")}>
        <span className="brand-mark">R</span>
        <span>
          RISK<span className="brand-dot">.</span>
        </span>
      </button>
      </div>

      <div className="header-save-game-controls">
  <button
    type="button"
    className="save-game-button"
    onClick={saveGame}
  >
    💾 Save Game
  </button>
</div>
    </>
  ) : (
    <>
      {/* Original navigation for all other pages */}
      <button className="brand" onClick={() => setScreen("home")}>
        <span className="brand-mark">R</span>
        <span>
          RISK<span className="brand-dot">.</span>
        </span>
      </button>

<nav className="navigation">
  <button className="nav-link" onClick={() => setScreen("home")}>
    Home
  </button>

  <button className="nav-link" onClick={startNewGame}>
    New Game
  </button>

  <button
    className="nav-link"
    onClick={async () => {
      await loadSavedGames();
      setScreen("savedGames");
    }}
  >
    War Sessions
  </button>

  {screen === "home" && (
    <button
      className="nav-link"
      onClick={() => setScreen("leaderboard")}
    >
      Leaderboard
    </button>
  )}
</nav>
    </>
  )}

</header>

      <main>
        {screen === "home" &&(
          <section className="hero page-width">
            <div className="hero-copy">
              <span className="eyebrow">YOUR STRATEGY. YOUR WORLD.</span>

              <h1>
                THE WORLD
                <br />
                IS <span>YOURS.</span>
              </h1>

              <p className="hero-description">
                Build your army. Make your move. Outthink your
                opponents and conquer all ten countries.
              </p>
             
             <div className="hero-actions">
               <button
                  className="button button-primary"
                  onClick={startNewGame}
                >
                   Start New Game <span aria-hidden="true">→</span>
                 </button>

                </div>

              <div className="stats">
                <div className="stat">
                  <strong>10</strong>
                  <span>COUNTRIES</span>
                </div>
                
                <div className="stat">
                  <strong>03</strong>
                  <span>DIFFICULTIES</span>
                </div>

                <div className="stat">
                  <strong>∞</strong>
                  <span>POSSIBILITIES</span>
                </div>
              </div>
            </div>
            
            <div className="hero-visual">
              <img
              src={homepageImage}
              alt="Risk strategy game battlefield"
              className="homepage-image"
              />
            </div>
          </section>
        )}

        {screen === "savedGames" && (
  <section className="page-width content-page saved-games-page">

    <button
      className="back-link"
      onClick={() => setScreen("home")}
    >
      ← Back to home
    </button>

    <span className="eyebrow">YOUR WAR SESSIONS</span>

    <h1 className="section-title">
      Return to the battlefield.
    </h1>

    <p className="section-description">
      Select a War Session to continue your conquest.
    </p>

    {savedGames.length === 0 ? (

      <div className="empty-saved-games">

        <h2>No saved war sessions yet</h2>

        <p>
          Start a new game and save your progress to see it here.
        </p>

        <button
          className="button button-primary"
          onClick={startNewGame}
        >
          Start New Game →
        </button>

      </div>

    ) : (

      <div className="saved-games-grid">

        {savedGames.map((savedGame) => {

          const savedState = savedGame.gameState;

          const startingCountry =
            savedGame.selectedCountry?.name || "Unknown country";

          return (

            <div
              className="saved-game-card"
              key={savedGame.id}
            >

              <div className="saved-game-card-heading">

                <span className="eyebrow">
                  SAVED WAR SESSION
                </span>

                <span className="saved-game-round">
                  ROUND {savedState?.round ?? 1}
                </span>

              </div>

              <h2>{startingCountry}</h2>

              <p>
                Starting country: {startingCountry}
              </p>

              <div className="saved-game-details">

                <span>
                  Difficulty: {savedGame.difficulty || "Medium"}
                </span>

                <span>
                  Round: {savedState?.round ?? 1}
                </span>

                <span>
                  Last saved:{" "}
                  {savedGame.savedAt
                    ? new Date(savedGame.savedAt).toLocaleString()
                    : "Unknown"}
                </span>

              </div>

              <div className="saved-game-actions">

                <button
                  className="button button-primary"
                  onClick={() => continueSavedGame(savedGame.id)}
                >
                  Resume War Session →
                </button>

                <button
                  className="button button-secondary"
                  onClick={() => deleteSavedGame(savedGame.id)}
                >
                  Delete
                </button>

              </div>

            </div>

          );

        })}

      </div>

    )}

  </section>
)}
{screen === "leaderboard" && (
  <section className="page-width content-page leaderboard-page">

    <button
      className="back-link"
      onClick={() => setScreen("home")}
    >
      ← Back to home
    </button>

    <span className="eyebrow">R RISK / GLOBAL STANDINGS</span>

    <h1 className="section-title">Leaderboard</h1>

    <p className="section-description">
      Compete with other commanders and earn your place
      among the greatest R RISK players.
    </p>

    <div className="leaderboard-panel">
      <div className="leaderboard-panel-heading">
        <h2>🏆 Top Players</h2>
        <span>ALL-TIME RANKINGS</span>
      </div>

      <div className="leaderboard-table-wrap">
        <div className="leaderboard-tabs">
  <button
    className={leaderboardTab === "humans" ? "active" : ""}
    onClick={() => setLeaderboardTab("humans")}
  >
    Human Players
  </button>

  <button
    className={leaderboardTab === "ai" ? "active" : ""}
    onClick={() => setLeaderboardTab("ai")}
  >
    AI Opponents
  </button>
</div>
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Victory Points</th>
              <th>Total Wins</th>
              <th>Games Played</th>
              <th>Win Rate</th>
            </tr>
          </thead>

          <tbody>
            {leaderboardLoading ? (
              <tr>
                <td colSpan={6}>Loading leaderboard...</td>
              </tr>
            ) : activeLeaderboardEntries.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="leaderboard-empty">
                    <span>🏆</span>
                    <h3>No rankings yet</h3>
                    <p>Complete a game to appear on the leaderboard.</p>
                  </div>
                </td>
              </tr>
            ) : (
              activeLeaderboardEntries.map((entry, index) => {
                const rank = index + 1;
                const suffix =
                  rank % 100 >= 11 && rank % 100 <= 13
                    ? "th"
                    : ({ 1: "st", 2: "nd", 3: "rd" }[rank % 10] || "th");

                return (
                  <tr key={entry.uid}>
                    <td>
                      <span className={`leaderboard-rank rank-${rank}`}>
                        {rank}{suffix}
                      </span>
                    </td>

                    <td>
                      <div className="leaderboard-player-cell">
                        {entry.photoURL ? (
                          <img
                            src={entry.photoURL}
                            alt=""
                            className="leaderboard-avatar"
                          />
                        ) : (
                          <div className="leaderboard-avatar leaderboard-avatar-fallback">
                            {entry.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span>{entry.displayName}</span>
                      </div>
                    </td>

                    <td>{entry.stats.victoryPoints} VP</td>
                    <td>{entry.stats.totalWins}</td>
                    <td>{entry.stats.gamesPlayed}</td>
                    <td>{entry.stats.winRate.toFixed(1)}%</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  </section>
)}
        {screen === "countries" &&(
          <section className="page-width content-page">
            <button className="back-link" onClick={() => setScreen("home")}>
              ← Back to home
            </button>
            <span className="eyebrow">01 / GAME SETUP</span>
            <h1 className="ection-title">Choose your battlefield.</h1>

            <p className="section-description">
               Select your starting country and the difficulty of your opponents.
            </p>

            <div className="setup-section">
              <h2>Choose difficulty</h2>

              <div className="difficulty-list">
                 {["Easy", "Medium", "Hard"].map((level) => (
                  <button
                  key={level}
                  className={
                    difficulty === level
                    ? "difficulty-card difficulty-active"
                      : "difficulty-card"
                  }
                  onClick={() => setDifficulty(level)}
                  aria-pressed={difficulty === level}
                  >
                    <span className="difficulty-symbol">
                      {level === "Easy"
                      ? "◉"
                        : level === "Medium"
                        ? "◈"
                          : "✦"
                      }
                    </span>
                    <span>{level}</span>

                    {difficulty === level &&(
                      <span className="check-mark">✓</span>
                    )}
                   
                  </button>
                 ))}
              </div>

              <p className="helper-text">
                Difficulty is selected locally. AI strategy can be improved later.
              </p>
            </div>

            <div className="country-heading">
              <h2>Select your country</h2>
              <span>{countries.length} COUNTRIES AVAILABLE</span>
            </div>

            <div className="country-grid">
              {countries.map((country) =>(
                <button
                key={country.id}
                className={
                  selectedCountry?.id === country.id
                  ? "country-card country-selected"
                  : "country-card"
                }
                onClick={() => setSelectedCountry (country)}
                aria-pressed={selectedCountry?.id === country.id}
                >
                  <span className="country-flag">{country.flag}</span>
                  <span className="country-name">{country.name}</span>

                  <span className="country-soldiers">
                    <span aria-hidden="true">♟</span> {country.soldiers} soldiers
                  </span>

                  {selectedCountry?.id === country.id &&(
                    <span className="selected-badge">SELECTED ✓</span>
                  )}
                </button>
              ))}
            </div>

            <div className="setup-footer">
              <div>
              <span className="helper-text">YOUR SELECTION</span>
            <p className="selection-summary">
              {selectedCountry
               ? `${selectedCountry.flag} ${selectedCountry.name} · ${selectedCountry.soldiers} soldiers`
               : "No country selected yet"}
            </p>
            </div>
            
            <button
            className="button button-primary"
            onClick={startBattle}
           disabled={!selectedCountry}
           >
            Enter the War Room →
           </button>
           </div>
          </section>
        )}
       {screen === "game" && selectedCountry && game && (
  <>
  {showAIFallbackPopup && (
  <div className="ai-fallback-overlay">
    <div className="ai-fallback-popup">
      <div className="ai-fallback-icon">⚠️</div>

      <h2>AI SYSTEM SWITCHED</h2>

      <p>
        {aiFallbackReason}

        Your NPC opponents are now using the built-in
        JavaScript AI system.
      </p>

      <p>
        Your game will continue normally, and all
        progress has been preserved.
      </p>

      <button
        onClick={() => setShowAIFallbackPopup(false)}
      >
        CONTINUE GAME
      </button>
    </div>
  </div>
)}

    <section className="war-room-only">
  
            {diceOutcome && (
              <div className="dice-outcome-overlay">
                <div className="dice-outcome-popup"
                role="dialog"
                aria-label="Battle dice outcome"
                >
                  <div className="dice-side attacker-side">
                    <h3>{diceOutcome.attackerName ?? "ATTACKER"}</h3>
                    <div className="dice-values">
                      {diceOutcome.attacker.map((die, index) =>(
                        <span className="dice-value" key={index}>
                          {die}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="dice-side defender-side">
                    <h3>{diceOutcome.defenderName ?? "DEFENDER"}</h3>
                    <div className="dice-values">
                      {diceOutcome.defender.map((die, index) => (
                        <span className="dice-value" key={index}>
                           {die}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                  className="dice-close-button"
                  onClick={() => setDiceOutcome(null)}
                  aria-label="Close dice outcome"
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            <div className="war-room war-room-fullscreen">
              <section className="panel map-panel fullscreen-map-panel">
                <div className="fullscreen-map-heading">
                  <span className="eyebrow">BATTLEFIELD</span>
                </div>
              

               <Battlefield
                  countries={game.countries}
                  players={game.players}
                  currentPlayerIndex={game.currentPlayerIndex}
                  round={game.round}
                 selectedCountryId={attackerCountryId}
                 attackAnimation={attackAnimation}
                 onSelectCountry={handleMapCountryClick}
                 moveMode={moveMode}
                 moveFromId={moveFromId}
                 moveToId={moveToId}
                 onSelectMoveCountry={handleSelectMoveCountry}
                 battleMessage={battleMessage}
                 battleLog={battleLog}
               />
               {game.players[game.currentPlayerIndex]?.type === "ai" &&
  !game.gameOver && (
    <div className="ai-thinking-indicator">
      <span className="ai-thinking-dot"></span>
      AI is thinking...
    </div>
)}
                {game.players[game.currentPlayerIndex]?.type === "human" &&
                  !game.gameOver && (
                 <div className="floating-game-controls">
                  
{game.players[game.currentPlayerIndex]?.type === "human" &&
  (game.players[game.currentPlayerIndex].reinforcementPool ?? 0) > 0 && (
    <>
      <button
        className="floating-fortify-button"
        onClick={() => {
          setFortifyMode((previous) => !previous);
          setMoveMode(false);
          setMoveFromId("");
          setMoveToId("");
        }}
      >
        🛡️ Fortify (
        {game.players[game.currentPlayerIndex].reinforcementPool})
      </button>

    </>
  )}

                   <button
                     className="floating-roll-button"
                      onClick={handleRollDice}
                     disabled={
                     !battleInProgress ||
                     attackerCountryId === null ||
                     defenderCountryId === null
                     }
                   >
        🎲 Roll Dice
      </button>
      <button
  className="floating-move-button"
  onClick={() => {
    setMoveMode((previous) => {
      if (previous) {
        setMoveFromId("");
        setMoveToId("");
        setSoldiersToMove(1);
      }

      return !previous;
    });

    setAttackerCountryId(null);
    setDefenderCountryId(null);
    setBattleInProgress(false);
  }}
  disabled={battleInProgress}
>
  ↔ Move Soldiers
</button>
     {moveMode && (
  <div className="soldier-movement-panel">
    <h3>Move Soldiers</h3>

   
<label>Move soldiers from:</label>

<select
  value={moveFromId}
  onChange={(e) => setMoveFromId(e.target.value)}
>
  <option value="">Select source country</option>

  {game.countries
    .filter((country) => {
      return (
        country.ownerId ===
          game.players[game.currentPlayerIndex].id &&
        country.soldiers >= 2
      );
    })
    .map((country) => (
      <option key={country.id} value={country.id}>
        {country.name} ({country.soldiers} soldiers)
      </option>
    ))}
</select>


    <label>Move soldiers to:</label>
    <select
      value={moveToId}
      onChange={(e) => setMoveToId(e.target.value)}
    >
      <option value="">Select destination country</option>

      {game.countries
        .filter(
          (country) =>
            country.ownerId ===
              game.players[game.currentPlayerIndex].id &&
            String(country.id) !== String(moveFromId)
        )
        .map((country) => (
          <option key={country.id} value={country.id}>
            {country.name} ({country.soldiers} soldiers)
          </option>
        ))}
    </select>

    <label>Number of soldiers:</label>
    <input
      type="number"
      min="1"
      max={
        game.countries.find(
          (country) => String(country.id) === String(moveFromId)
        )?.soldiers - 1 || 1
      }
      value={soldiersToMove}
      onChange={(e) => setSoldiersToMove(e.target.value)}
    />

    <button onClick={handleMoveSoldiers}>
      Confirm Movement
    </button>

    <button onClick={() => setMoveMode(false)}>
      Cancel
    </button>
  </div>
)}

      <button
        className="floating-skip-button"
        onClick={handleStopAttack}
        disabled={
        battleInProgress ||
       (game.players[game.currentPlayerIndex].reinforcementPool ?? 0) > 0
        }
     >
        Skip Turn
     </button>

      <button
        className="floating-end-button"
        onClick={handleStopAttack}
        disabled={
        battleInProgress ||
       (game.players[game.currentPlayerIndex].reinforcementPool ?? 0) > 0
        }
     >
        End Attack
     </button>

    </div>
  )}
  
   {fortifyMode &&
    game.players[game.currentPlayerIndex]?.type === "human" &&
    (game.players[game.currentPlayerIndex].reinforcementPool ?? 0) > 0 && (
     <div className="fortify-panel">
      <h3>Fortify Your Territories</h3>

      <p>
        Reinforcements available:{" "}
        {game.players[game.currentPlayerIndex].reinforcementPool}
      </p>

      <label>Select country:</label>

      <select
        value={fortifyCountryId}
        onChange={(e) => setFortifyCountryId(e.target.value)}
      >
        <option value="">Choose your country</option>

        {game.countries
          .filter(
            (country) =>
              country.ownerId ===
              game.players[game.currentPlayerIndex].id
          )
          .map((country) => (
            <option key={country.id} value={country.id}>
              {country.name} ({country.soldiers} soldiers)
            </option>
          ))}
   
      </select>

      <label>Soldiers to allocate:</label>

      <input
        type="number"
        min="1"
        max={game.players[game.currentPlayerIndex].reinforcementPool}
        value={fortifyAmount}
        onChange={(e) => setFortifyAmount(e.target.value)}
      />

      <button
        onClick={handleFortify}
        disabled={
          !fortifyCountryId ||
          Number(fortifyAmount) < 1 ||
          Number(fortifyAmount) >
            game.players[game.currentPlayerIndex].reinforcementPool
        }
      >
        Allocate Soldiers
      </button>
     </div>
   )}
   


  {game.players[game.currentPlayerIndex]?.type === "ai" &&
  !game.gameOver && (
    <div className="floating-fast-forward-container">
      <button
        type="button"
        className="floating-fast-forward-button"
        onClick={() => setFastForward((previous) => !previous)}
      >
        {fastForward ? "Normal Speed" : "⏩ Fast Forward"}
      </button>
    </div>
  )}

 
                 { game.gameOver && (
                  <div className="winner-overlay" role="alert">
                    <div className="winner-message">
                      <span className="eyebrow">GAME OVER</span>
                      <h1>
                        {game.gameOverReason === "human-eliminated"
                       ? "YOU LOST"
                       : game.winnerId === "human"
                       ? "YOU'RE THE WINNER!"
                       : `${
                        game.players.find(
                       (player) => player.id === game.winnerId
                       )?.name ?? "An opponent"
                        } WINS!`}
                    </h1>
                     <p>
                        {game.gameOverReason === "human-eliminated"
                       ? "You have lost control of all your countries."
                       : "All countries have been conquered."}
                    </p>
                      <button
                         className="button button-primary"
                         onClick={startNewGame}
                         >
                          Play Again.
                         </button>
                    </div>
                    </div>
                  )}
              
              </section>
            </div>
          </section>
            </>
        )}
        
      </main>
      <footer className="footer">
        <span>
          <strong>
            RISK<span className="brand-dot">.</span>
          </strong>{" "}
          STRATEGY REIMAGINED
        </span>

        <span>THINK AHEAD. FIGHT SMART.</span>
      </footer>
    </div>
  );
}

export default App;
