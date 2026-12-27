export function Create_Game(
  countries,
  selectedCountryId,
  difficulty = "Medium",
  playerName = "Player"
) {
  if (!Array.isArray(countries)) {
    throw new TypeError("Countries must be an array.");
  }

  if (!countries.some((country) => country.id === selectedCountryId)) {
    throw new Error("The selected country does not exist.");
  }

  const aiPlayers = [
    {
      id: "ai-1",
      name: "Opponent 1",
      type: "ai",
      color: "#f0f333",
      reinforcementPool: 0,
      difficulty,
      neutralCapturesThisRound: 0
    },
    {
      id: "ai-2",
      name: "Opponent 2",
      type: "ai",
      color: "#f67df0",
      reinforcementPool: 0,
      difficulty,
     neutralCapturesThisRound: 0
    },
    {
      id: "ai-3",
      name: "Opponent 3",
      type: "ai",
      color: "#F4A261",
      reinforcementPool: 0,
      difficulty,
      neutralCapturesThisRound: 0
    },
  ];

  const players = [
    {
      id: "human",
      name: playerName || "Player",
      type: "human",
      color: "#7cdde6",
      reinforcementPool: 0,
      difficulty: null,
      neutralCapturesThisRound: 0
    },
    ...aiPlayers,
  ];

  // Randomly choose who plays first.
  const firstPlayerIndex = Math.floor(Math.random() * players.length);

  // The selected country belongs to the human player.
  const availableCountries = countries.filter(
    (country) => country.id !== selectedCountryId
  );

  // Randomly shuffle the remaining countries.
  for (let i = availableCountries.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [availableCountries[i], availableCountries[j]] = [
      availableCountries[j],
      availableCountries[i],
    ];
  }

  // Give each AI one starting country.
  const aiCountryIds = availableCountries.slice(0, 3).map(
    (country, index) => ({
      countryId: country.id,
      ownerId: aiPlayers[index].id,
    })
  );

  const gameCountries = countries.map((country) => {
    let ownerId = null;

    if (country.id === selectedCountryId) {
      ownerId = "human";
    } else {
      const aiAssignment = aiCountryIds.find(
        (assignment) => assignment.countryId === country.id
      );

      ownerId = aiAssignment ? aiAssignment.ownerId : null;
    }

    const owner = players.find((player) => player.id === ownerId);

    return {
      ...country,
      ownerId,
      color: owner ? owner.color : "#64748B",
    };
  });

  return {
    round: 1,
    firstPlayerIndex,
    currentPlayerIndex: firstPlayerIndex,
    difficulty,
    players,
    countries: gameCountries,
    gameOver: false,
  };
}

export function checkHumanElimination(game) {
  const humanOwnsCountry = game.countries.some(
    (country) => country.ownerId === "human"
  );

  if (!humanOwnsCountry) {
    return {
      ...game,
      gameOver: true,
      gameOverReason: "human-eliminated",
    };
  }

  return game;
}



export function startNextRound(game) {
  if (!game || game.gameOver) {
    return game;
  }

  // Identify players who still control at least one country.
  const activePlayers = game.players.filter((player) =>
    game.countries.some(
      (country) => country.ownerId === player.id
    )
  );

  if (activePlayers.length <= 1) {
    return updateGameStatus(game, game.countries);
  }

  // Calculate reinforcement pools for the new round.
  // Each owned country earns 2 soldiers.
  const updatedPlayers = game.players.map((player) => {
    const ownedCountries = game.countries.filter(
      (country) => country.ownerId === player.id
    );

    return {
      ...player,
      reinforcementPool: ownedCountries.length * 2,
      neutralCapturesThisRound: 0,
    };
  });

  // Preserve the existing country soldier counts.
  const updatedCountries = game.countries;

  // Determine the next round's starting player.
  const playerCount = game.players.length;
  const firstIndex = game.firstPlayerIndex ?? 0;

  const activeIndexes = Array.from(
    { length: playerCount },
    (_, offset) => (firstIndex + offset) % playerCount
  ).filter((index) =>
    updatedCountries.some(
      (country) => country.ownerId === game.players[index].id
    )
  );

  return {
    ...game,
    round: game.round + 1,
    countries: updatedCountries,
    players: updatedPlayers,
    currentPlayerIndex: activeIndexes[0],
  };
}


export function endTurn(game) {
  if (!game || game.gameOver) {
    return game;
  }
const currentPlayer = game.players[game.currentPlayerIndex];

if ((currentPlayer?.reinforcementPool ?? 0) > 0) {
  throw new Error(
    "You must allocate all reinforcement soldiers before ending your turn."
  );
}
  const players = game.players;
  const playerCount = players.length;
  const firstIndex = game.firstPlayerIndex ?? 0;

  // Build the correct turn order, starting with the original
  // first player and skipping anyone who has been eliminated.
  const activeIndexes = Array.from(
    { length: playerCount },
    (_, offset) => (firstIndex + offset) % playerCount
  ).filter((index) => {
    const player = players[index];

    return (
      player &&
      game.countries.some(
        (country) => country.ownerId === player.id
      )
    );
  });

  // If one or no active players remain, check the game result.
  if (activeIndexes.length <= 1) {
    return updateGameStatus(game, game.countries);
  }

  // Find the current player's position in the active turn order.
  const currentPosition = activeIndexes.indexOf(
    game.currentPlayerIndex
  );

  // If the current player is no longer active, move to the
  // first remaining player and let the game continue safely.
  if (currentPosition === -1) {
    return {
      ...game,
      currentPlayerIndex: activeIndexes[0],
    };
  }

  const nextPosition = currentPosition + 1;

  // If all active players have had their turn, begin a new round.
  if (nextPosition >= activeIndexes.length) {
    return startNextRound(game);
  }

  // Otherwise, move to the next active player.
  return {
    ...game,
    currentPlayerIndex: activeIndexes[nextPosition],
  };
}


// Deploy reinforcements for the human player.
// The player must own the selected country and have enough soldiers
// available in their reinforcement pool.


export function deployReinforcements(game, countryId, amount) {
  if (!game || game.gameOver) {
    throw new Error("The game is already over.");
  }

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer || currentPlayer.type !== "human") {
    throw new Error("It is not your turn.");
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Enter a valid number of soldiers.");
  }

  const availableSoldiers = currentPlayer.reinforcementPool || 0;

  if (availableSoldiers <= 0) {
    throw new Error("You have no reinforcements available.");
  }

  if (amount > availableSoldiers) {
    throw new Error("You do not have enough reinforcement soldiers.");
  }

  const country = game.countries.find(
    (item) => String(item.id) === String(countryId)
  );

  if (!country) {
    throw new Error("Country not found.");
  }

  if (country.ownerId !== currentPlayer.id) {
    throw new Error("You can only reinforce a country you own.");
  }

  return {
    ...game,

    countries: game.countries.map((item) =>
      String(item.id) === String(countryId)
        ? {
            ...item,
            soldiers: (item.soldiers || 0) + amount,
          }
        : item
    ),

    players: game.players.map((player) =>
      player.id === currentPlayer.id
        ? {
            ...player,
            reinforcementPool: availableSoldiers - amount,
          }
        : player
    ),

    lastReinforcement: {
      player: currentPlayer.name,
      country: country.name,
      amount,
    },
  };
}


// Automatically deploy an AI player's entire reinforcement pool to one of its own countries. The AI prefers its country with the
// most soldiers, using the first owned country if counts are tied.

export function deployAIReinforcements(game, playerId) {
  if (!game || game.gameOver) return game;

  const player = game.players.find(
    (item) => item.id === playerId
  );

  if (!player || player.type !== "ai") {
    throw new Error("The specified player is not an AI opponent.");
  }

  const availableSoldiers = player.reinforcementPool || 0;

  if (availableSoldiers <= 0) return game;

  const ownedCountries = game.countries.filter(
    (country) => country.ownerId === playerId
  );

  if (ownedCountries.length === 0) {
    return {
      ...game,
      players: game.players.map((item) =>
        item.id === playerId
          ? { ...item, reinforcementPool: 0 }
          : item
      ),
    };
  }

  const enemies = game.countries.filter(
    (country) =>
      country.ownerId !== playerId &&
      country.ownerId !== null &&
      country.ownerId !== undefined
  );

  const neutralCountries = game.countries.filter(
    (country) =>
      country.ownerId === null ||
      country.ownerId === undefined
  );

  const difficulty = String(
    player.difficulty || game.difficulty || "Medium"
  ).toLowerCase();

  // Determine the AI commander's reinforcement strategy.
  const personalityStrategies = {
    "ai-1": "aggressive",
    "ai-2": "defensive",
    "ai-3": "strategic",
  };

  const personality = personalityStrategies[playerId] || "strategic";

  // Identify the weakest enemy and strongest enemy.
  const weakestEnemy = enemies.length
    ? Math.min(...enemies.map((country) => country.soldiers || 0))
    : 0;

  const strongestEnemy = enemies.length
    ? Math.max(...enemies.map((country) => country.soldiers || 0))
    : 0;

  // Calculate a strategic score for every owned country.
  const scores = ownedCountries.map((country) => {
    const soldiers = country.soldiers || 0;

    // Attack potential: ability to defeat a weak enemy.
    const attackScore =
      enemies.length > 0
        ? Math.max(0, 12 - Math.max(0, weakestEnemy - soldiers))
        : 5;

    // Defensive pressure: vulnerability to stronger enemies.
    const defenceScore =
      enemies.length > 0
        ? Math.max(0, strongestEnemy - soldiers + 3)
        : 3;

    // Neutral expansion opportunity.
    const neutralScore =
      neutralCountries.length > 0 &&
      (player.neutralCapturesThisRound || 0) < 1
        ? 5
        : 0;

    let score;

    if (personality === "aggressive") {
      score = attackScore * 1.8 + neutralScore;
    } else if (personality === "defensive") {
      score = defenceScore * 1.8 + attackScore * 0.4;
    } else {
      score = attackScore + defenceScore + neutralScore;
    }

    // Difficulty affects how effectively the AI evaluates its position.
    if (difficulty === "easy") {
      score = score * 0.7 + Math.random() * 5;
    } else if (difficulty === "hard") {
      score +=
        attackScore * 0.5 +
        defenceScore * 0.5;
    }

    return {
      countryId: country.id,
      score: Math.max(1, score),
    };
  });

  // Allocate soldiers one at a time to the highest-scoring country.
  const allocationMap = new Map();

  for (let i = 0; i < availableSoldiers; i++) {
    scores.sort((a, b) => b.score - a.score);

    const target = scores[0];

    allocationMap.set(
      String(target.countryId),
      (allocationMap.get(String(target.countryId)) || 0) + 1
    );

    // Recalculate the target's priority after reinforcement.
    target.score *= 0.75;
  }

  const updatedCountries = game.countries.map((country) => {
    const amount =
      allocationMap.get(String(country.id)) || 0;

    return amount > 0
      ? {
          ...country,
          soldiers: (country.soldiers || 0) + amount,
        }
      : country;
  });

  const updatedPlayers = game.players.map((item) =>
    item.id === playerId
      ? { ...item, reinforcementPool: 0 }
      : item
  );

  return {
    ...game,
    countries: updatedCountries,
    players: updatedPlayers,
    lastReinforcement: {
      player: player.name,
      allocation: [...allocationMap.entries()].map(
        ([countryId, amount]) => ({
          countryId,
          amount,
        })
      ),
      amount: availableSoldiers,
    },
  };
}



export function getJavaScriptAIDecision(
  game,
  playerId,
  canMove = true,
  difficulty = "Medium"
) {
  const player = game.players.find(
    (item) => item.id === playerId
  );

  if (!player || player.type !== "ai") {
    return {
      action: "end_turn",
      reason: "No active AI player.",
    };
  }

  const personality = {
    "ai-1": "aggressive",
    "ai-2": "defensive",
    "ai-3": "strategic",
  }[playerId] || "strategic";

  const difficultyLevel = String(
    difficulty || player.difficulty || game.difficulty || "Medium"
  ).trim().toLowerCase();

  const ownedCountries = game.countries.filter(
    (country) => String(country.ownerId) === String(playerId)
  );

  const neutralCountries = game.countries.filter(
    (country) =>
      country.ownerId === null ||
      country.ownerId === undefined
  );

  const enemyCountries = game.countries.filter(
    (country) =>
      country.ownerId !== null &&
      country.ownerId !== undefined &&
      String(country.ownerId) !== String(playerId)
  );

  const attackingCountries = ownedCountries.filter(
    (country) => Number(country.soldiers) >= 2
  );

  // 1. Capture a neutral country when permitted.
  // Neutral captures are automatic, so no numerical
  // advantage calculation is necessary.
  if (
    neutralCountries.length > 0 &&
    (player.neutralCapturesThisRound ?? 0) < 1 &&
    attackingCountries.length > 0
  ) {
    const orderedAttackers = [...attackingCountries].sort(
      (a, b) =>
        personality === "aggressive"
          ? Number(b.soldiers) - Number(a.soldiers)
          : Number(a.soldiers) - Number(b.soldiers)
    );

    const attacker = orderedAttackers[0];

    const defender =
      difficultyLevel === "easy"
        ? neutralCountries[0]
        : [...neutralCountries].sort(
            (a, b) =>
              Number(b.soldiers) - Number(a.soldiers)
          )[0];

    return {
      action: "attack",
      attackerCountryId: attacker.id,
      defenderCountryId: defender.id,
      reason:
        personality === "aggressive"
          ? "Expanding aggressively into neutral territory."
          : personality === "defensive"
          ? "Securing additional territory while preserving forces."
          : "Selecting a strategically valuable neutral territory.",
    };
  }

  // 2. Difficulty and personality attack thresholds.
 const attackThresholds = {
  easy: {
    aggressive: 0,
    defensive: 2,
    strategic: 1,
  },
  medium: {
    aggressive: -1,
    defensive: 1,
    strategic: 0,
  },
  hard: {
    aggressive: -2,
    defensive: 0,
    strategic: -1,
  },
};

  const threshold =
    attackThresholds[difficultyLevel]?.[personality] ??
    attackThresholds.medium.strategic;

  // Calculate rival military strengths.
  const rivalStrengths = game.players
    .filter((item) => String(item.id) !== String(playerId))
    .map((rival) => ({
      id: rival.id,
      strength: game.countries
        .filter(
          (country) =>
            String(country.ownerId) === String(rival.id)
        )
        .reduce(
          (total, country) =>
            total + Number(country.soldiers || 0),
          0
        ),
    }));

  const strongestRivalStrength = Math.max(
    0,
    ...rivalStrengths.map((rival) => rival.strength)
  );

  // 3. Evaluate enemy attacks.
  const possibleAttacks = [];

  for (const attacker of attackingCountries) {
    for (const defender of enemyCountries) {
      const availableAttackers =
        Number(attacker.soldiers) - 1;

      const defendingSoldiers =
        Number(defender.soldiers);

      const advantage =
        availableAttackers - defendingSoldiers;

      if (advantage < threshold) continue;

      let score = advantage * 3;

      if (personality === "aggressive") {
        score += availableAttackers * 0.4;
      }

      if (personality === "defensive") {
        score -= defendingSoldiers * 0.5;
      }

      if (personality === "strategic") {
        score += advantage * 0.75;
      }

      // Medium: favour weaker enemy garrisons.
      if (difficultyLevel === "medium") {
        if (defendingSoldiers <= 2) {
          score += 1.5;
        }
      }

      // Hard: consider enemy strength and strategic value.
      if (difficultyLevel === "hard") {
        const rival = rivalStrengths.find(
          (item) =>
            String(item.id) === String(defender.ownerId)
        );

        const rivalStrength = rival?.strength || 0;

        const rivalThreat =
          strongestRivalStrength > 0
            ? rivalStrength / strongestRivalStrength
            : 0;

        score += rivalThreat * 2;

        score +=
          Math.max(2, Math.floor(defendingSoldiers / 2)) *
          0.25;

        if (defendingSoldiers <= 2) {
          score += 1.5;
        }
      }

      possibleAttacks.push({
        attacker,
        defender,
        advantage,
        score,
      });
    }
  }

  if (possibleAttacks.length > 0) {
    // Easy makes a simpler selection from valid opportunities.
    // Medium and Hard compare the available opportunities.
    if (difficultyLevel !== "easy") {
      possibleAttacks.sort(
        (a, b) =>
          b.score - a.score ||
          b.advantage - a.advantage
      );
    }

    const bestAttack = possibleAttacks[0];

    return {
      action: "attack",
      attackerCountryId: bestAttack.attacker.id,
      defenderCountryId: bestAttack.defender.id,
      reason:
        personality === "aggressive"
          ? "Attacking to weaken opponents and expand territory."
          : personality === "defensive"
          ? "Taking a favourable opportunity while preserving military strength."
          : "Selecting an enemy territory based on strategic value.",
    };
  }

  // 4. Move soldiers if a useful movement is available.
  if (canMove && ownedCountries.length >= 2) {
    const strongest = [...ownedCountries].sort(
      (a, b) => Number(b.soldiers) - Number(a.soldiers)
    )[0];

    const weakest = [...ownedCountries].sort(
      (a, b) => Number(a.soldiers) - Number(b.soldiers)
    )[0];

    if (
      strongest.id !== weakest.id &&
      Number(strongest.soldiers) > 2 &&
      Number(weakest.soldiers) <
        Number(strongest.soldiers) - 1
    ) {
      const amount = Math.floor(
        (Number(strongest.soldiers) - 1) / 2
      );

      return {
        action: "move_soldiers",
        sourceCountryId: strongest.id,
        destinationCountryId: weakest.id,
        amount,
        reason:
          personality === "defensive"
            ? "Strengthening a vulnerable defensive position."
            : personality === "aggressive"
            ? "Concentrating soldiers to prepare for future attacks."
            : "Repositioning forces to improve military strength.",
      };
    }
  }

  return {
    action: "end_turn",
    reason: "No worthwhile attacks or strategic movements remain.",
  };
}



export function moveSoldiers(
  game,
  sourceCountryId,
  destinationCountryId,
  amount
) {
  if (!game || game.gameOver) {
    throw new Error("The game is already over.");
  }

  const currentPlayer = game.players[game.currentPlayerIndex];

  if (!currentPlayer) {
    throw new Error("Current player not found.");
  }

  if (
    String(sourceCountryId) === String(destinationCountryId)
  ) {
    throw new Error("Choose two different countries.");
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Enter a valid number of soldiers.");
  }

  const source = game.countries.find(
    (country) => String(country.id) === String(sourceCountryId)
  );

  const destination = game.countries.find(
    (country) => String(country.id) === String(destinationCountryId)
  );

  if (!source || !destination) {
    throw new Error("Source or destination country not found.");
  }

  // Both countries must belong to the current player.
  if (
    source.ownerId !== currentPlayer.id ||
    destination.ownerId !== currentPlayer.id
  ) {
    throw new Error(
      "You can only move soldiers between countries you control."
    );
  }

  // Always leave at least one soldier behind.
  if (amount >= source.soldiers) {
    throw new Error(
      "You must leave at least one soldier in the source country."
    );
  }

  const updatedCountries = game.countries.map((country) => {
    if (String(country.id) === String(sourceCountryId)) {
      return {
        ...country,
        soldiers: country.soldiers - amount,
      };
    }

    if (String(country.id) === String(destinationCountryId)) {
      return {
        ...country,
        soldiers: country.soldiers + amount,
      };
    }

    return country;
  });

  return {
    ...game,
    countries: updatedCountries,
    lastMovement: {
      player: currentPlayer.name,
      source: source.name,
      destination: destination.name,
      amount,
    },
  };
}


function rollDice(count) {
  return Array.from(
    { length: count },
    () => Math.floor(Math.random() * 6) + 1
  ).sort((a, b) => b - a);
}


export function resolveAttack(game, attackerCountryId, defenderCountryId) {
  if (game.gameOver) {
    throw new Error("The game is already over.");
  }

  const currentPlayer = game.players[game.currentPlayerIndex];
  if ((currentPlayer.reinforcementPool ?? 0) > 0) {
  throw new Error(
    "You must allocate all reinforcement soldiers before attacking."
  );
}

  const attacker = game.countries.find(
    (country) => country.id === attackerCountryId
  );

  const defender = game.countries.find(
    (country) => country.id === defenderCountryId
  );

  if (!attacker || !defender) {
    throw new Error("The attacking or defending country does not exist.");
  }

  if (attacker.id === defender.id) {
    throw new Error("You cannot attack your own country.");
  }

  if (attacker.ownerId !== currentPlayer.id) {
    throw new Error("You can only attack from a country you own.");
  }

  if (defender.ownerId === currentPlayer.id) {
    throw new Error("You cannot attack your own country.");
  }

  if (attacker.soldiers < 2) {
    throw new Error("You need at least 2 soldiers to attack.");
  }

if (defender.ownerId === null || defender.ownerId === undefined) {
  if ((currentPlayer.neutralCapturesThisRound ?? 0) >= 1) {
  throw new Error(
    "You have already captured a neutral country this round. Try again next round."
  );
}
  const countries = game.countries.map(country => {
    // The attacking country keeps all its soldiers.
    if (country.id === attacker.id) {
      return {
        ...country,
        soldiers: attacker.soldiers
      };
    }

    // Capture the neutral country and keep all its soldiers.
    if (country.id === defender.id) {
      return {
        ...country,
        ownerId: currentPlayer.id,
        color: currentPlayer.color,
        soldiers: defender.soldiers
      };
    }

    return country;
  });
const updatedPlayers = game.players.map(player =>
  player.id === currentPlayer.id
    ? {
        ...player,
        neutralCapturesThisRound:
          (player.neutralCapturesThisRound ?? 0) + 1
      }
    : player
);
return checkHumanElimination({
  ...game,
  countries,
  players: updatedPlayers,
  lastBattle: {
      attackerCountryId,
      defenderCountryId,
      neutralCapture: true,
      conquered: true,
      battleFinished: true,
      attackerLosses: 0,
      defenderLosses: 0,
      attackerRolls: [],
      defenceRolls: [],
      message: `${defender.name} was captured automatically! No soldiers were lost, and you gained control of all ${defender.soldiers} soldiers in that country.`
    }
  });
}



  // ENEMY-OWNED COUNTRY: use the normal dice battle.
  if (defender.soldiers < 1) {
    throw new Error("The defending country must have at least 1 soldier.");
  }

  // The attacker must leave 1 soldier behind.
// All defending soldiers are available to defend.
const attackingSoldiers = attacker.soldiers - 1;
const defendingSoldiers = defender.soldiers;

// Both sides roll the same number of dice.
const diceCount = Math.min(
  attackingSoldiers,
  defendingSoldiers
);

if (diceCount < 1) {
  throw new Error(
    "The attacker needs at least 2 soldiers to battle."
  );
}

  const attackerRolls = rollDice(diceCount).sort(
    (a, b) => b - a
  );

  const defenceRolls = rollDice(diceCount).sort(
    (a, b) => b - a
  );


  let attackerLosses = 0;
  let defenderLosses = 0;

  const comparisons = Math.min(
    attackerRolls.length,
    defenceRolls.length
  );

  
for (let i = 0; i < comparisons; i++) {
  if (attackerRolls[i] > defenceRolls[i]) {
    defenderLosses++;
  } else if (attackerRolls[i] < defenceRolls[i]) {
    attackerLosses++;
  }
  // If both dice are equal, neither player loses a soldier.
}


  let newAttackerSoldiers = attacker.soldiers - attackerLosses;
  let newDefenderSoldiers = defender.soldiers - defenderLosses;
  let conquered = false;


if (newDefenderSoldiers <= 0 && newAttackerSoldiers > 1) {
  conquered = true;

  // Leave one soldier behind in the attacking country.
  newAttackerSoldiers -= 1;

  // Award the greater of 2 soldiers or half the
  // conquered country's original soldier count, rounded down.
  const conquestBonus = Math.max(
    2,
    Math.floor(defender.soldiers / 2)
  );

  // The conquered country keeps 1 occupying soldier
  // plus the conquest reward.
  newDefenderSoldiers = 1 + conquestBonus;
} else if (newDefenderSoldiers <= 0) {
  newDefenderSoldiers = 1;
}

  const countries = game.countries.map((country) => {
    if (country.id === attacker.id) {
      return {
        ...country,
        soldiers: newAttackerSoldiers,
      };
    }
if (country.id === defender.id) {
  return conquered
    ? {
        ...country,
        ownerId: currentPlayer.id,
        color: currentPlayer.color,
        soldiers: newDefenderSoldiers,
      }
    : {
        ...country,
        soldiers: newDefenderSoldiers,
      };
}

    return country;
  });

return checkHumanElimination({
  ...game,
  countries,
   
lastBattle: {
  attackerCountryId,
  defenderCountryId,
  neutralCapture: false,
  attackerRolls,
  defenceRolls,
  attackerLosses,
  defenderLosses,
  conquered,
  conquestBonus: conquered
    ? Math.max(2, Math.floor(defender.soldiers / 2))
    : 0,
  battleFinished: conquered || newAttackerSoldiers <= 1,
},
  });
}


export function updateGameStatus(
  previousGame,
  updatedCountries,
  eliminatingPlayerId = null,
  playersAfterUpdate = previousGame.players
) {
  const eliminatingPlayer = previousGame.players.find(
    (player) => player.id === eliminatingPlayerId
  );

  const updatedPlayers = previousGame.players.map((player) => {
  const latestPlayer = playersAfterUpdate.find(
    (item) => item.id === player.id
  );
  player = { ...player, ...latestPlayer };

    const hadCountries = previousGame.countries.some(
      (country) => country.ownerId === player.id
    );

    const hasCountries = updatedCountries.some(
      (country) => country.ownerId === player.id
    );

    if (!hasCountries && hadCountries) {
      return {
        ...player,
        eliminated: true,
        eliminatedBy: eliminatingPlayer
          ? eliminatingPlayer.name
          : "Unknown",
      };
    }

    return {
      ...player,
      eliminated: !hasCountries,
      eliminatedBy: player.eliminatedBy ?? null,
    };
  });

  // Check whether the human player still owns a country.
  const humanHasCountries = updatedCountries.some(
    (country) => country.ownerId === "human"
  );

  // Check whether one player owns all the countries.
  const firstCountry = updatedCountries[0];

  const winnerId =
    firstCountry &&
    firstCountry.ownerId &&
    updatedCountries.every(
      (country) => country.ownerId === firstCountry.ownerId
    )
      ? firstCountry.ownerId
      : null;

  // End the game if the human player has been eliminated.
  if (!humanHasCountries) {
    return {
      ...previousGame,
      players: updatedPlayers,
      countries: updatedCountries,
      gameOver: true,
      gameOverReason: "human-eliminated",
      winnerId:
  eliminatingPlayerId && eliminatingPlayerId !== "human"
    ? eliminatingPlayerId
    : null,
    };
  }

  return {
    ...previousGame,
    players: updatedPlayers,
    countries: updatedCountries,
    gameOver: winnerId !== null,
    gameOverReason: winnerId !== null ? "winner-declared" : null,
    winnerId,
  };
}
