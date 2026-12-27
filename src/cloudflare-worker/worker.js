
function getCorsHeaders(request) {
  const origin = request.headers.get("Origin");

  const isLocalhost =
    /^http:\/\/localhost:\d+$/.test(origin || "");

  // Add your production website domain here when deploying.
  const allowedProductionOrigins = [];

  const isAllowed =
    isLocalhost || allowedProductionOrigins.includes(origin);

  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };

  if (isAllowed) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
  });
}

function isGeminiDailyQuotaExhausted(errorPayload) {
  const apiError = errorPayload?.error || {};
  const details = Array.isArray(apiError.details)
    ? apiError.details
    : [];

  const violations = details.flatMap(
    (detail) => detail.violations || []
  );

  const quotaInformation = violations
    .map((item) => [
      item.quotaMetric,
      item.quotaId,
      item.description,
    ].filter(Boolean).join(" "))
    .join(" ");

  const errorInformation = [
    apiError.message,
    quotaInformation,
  ].filter(Boolean).join(" ");

  return /per.?day|daily|day.?quota/i.test(errorInformation);
}

// NPC personalities
const personalities = {
  "ai-1": {
    name: "Aggressive Commander",
    strategy: `
Expand rapidly.
Prefer vulnerable territories.
Build powerful attacking armies.
Accept calculated risks when worthwhile.
Avoid battles with extremely poor chances.
`,
  },

  "ai-2": {
    name: "Defensive Commander",
    strategy: `
Protect your territories.
Preserve soldiers.
Reinforce vulnerable positions.
Strengthen weak defensive territories.
Attack mainly with a clear advantage.
Avoid unnecessary casualties.
`,
  },

  "ai-3": {
    name: "Strategic Commander",
    strategy: `
Evaluate the complete board.
Balance expansion, defence and military strength.
Identify the strongest rival.
Consider long-term positioning.
Choose actions that improve your chance of winning.
`,
  },
};

export default {
  async fetch(request, env) {
    const corsHeaders = getCorsHeaders(request);

    // Browser preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders,
      });
    }

    // Simple health check
    if (request.method === "GET") {
      return jsonResponse(
        {
          success: true,
          message: "Risk Game Gemini AI Worker is running.",
          provider: "Google Gemini",
          model: "gemini-3.5-flash-lite",
        },
        200,
        corsHeaders
      );
    }

    if (request.method !== "POST") {
      return jsonResponse(
        { error: "Only POST requests are supported." },
        405,
        corsHeaders
      );
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse(
        { error: "GEMINI_API_KEY secret is missing." },
        503,
        corsHeaders
      );
    }

    try {
    const {
  mode = "decision",
  game,
  playerId,
  canMove = true,
  difficulty: requestedDifficulty,
  battle = null,
} = await request.json();
// Generate dynamic battle commentary.
if (mode === "battle_commentary") {
  if (!battle) {
    return jsonResponse(
      { error: "Battle information is missing." },
      400,
      corsHeaders
    );
  }

const prompt = `
You are a concise commentator for a Risk strategy game.

Write exactly ONE short, direct sentence describing the completed battle.

RULES:
- Use the NPC's name.
- Use neutral, factual language.
- Do not use dramatic, emotional or exaggerated language.
- Do not repeat dice results, soldier losses or conquest announcements.
- Do not repeat information already displayed in the game.
- Do not invent events or outcomes.
- Keep the sentence under 15 words.

Battle information:
${JSON.stringify(battle)}
`;

 let response;
let errorMessage = "";

for (let attempt = 1; attempt <= 2; attempt++) {
  response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 100,
        },
      }),
    }
  );

  if (response.ok) break;

  errorMessage = await response.text();

  if (
    ![429, 500, 502, 503, 504].includes(response.status) ||
    attempt === 2
  ) {
    break;
  }

  await new Promise((resolve) =>
    setTimeout(resolve, 3000)
  );
}

if (!response.ok) {
  console.error("Battle commentary failed:", {
    status: response.status,
    details: errorMessage,
  });

  return jsonResponse(
    {
      error: "Battle commentary unavailable.",
    },
    503,
    corsHeaders
  );
}

 if (!response.ok) {
  const errorText = await response.text();

  let errorPayload = null;

  try {
    errorPayload = JSON.parse(errorText);
  } catch {
    // Keep the original error text.
  }

  const errorMessage =
    errorPayload?.error?.message ||
    errorText ||
    "Unknown Gemini API error.";

  console.error("Gemini battle commentary API error:", {
    status: response.status,
    details: errorMessage,
  });

  return jsonResponse(
    {
      error: "Battle commentary is temporarily unavailable.",
      details: errorMessage,
      upstreamStatus: response.status,
    },
    503,
    corsHeaders
  );
}

  const result = await response.json();

  const commentary = result.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();

  if (!commentary) {
    return jsonResponse(
      { error: "Gemini returned empty battle commentary." },
      502,
      corsHeaders
    );
  }

  return jsonResponse(
    { commentary },
    200,
    corsHeaders
  );
}

      // Validate game information
      if (
        !game ||
        !Array.isArray(game.players) ||
        !Array.isArray(game.countries) ||
        !playerId
      ) {
        return jsonResponse(
          { error: "Invalid game information." },
          400,
          corsHeaders
        );
      }

      const player = game.players.find(
        (item) =>
          String(item.id) === String(playerId) &&
          item.type === "ai"
      );

      if (!player) {
        return jsonResponse(
          { error: "NPC player not found." },
          400,
          corsHeaders
        );
      }

      const difficulty =
  requestedDifficulty ||
  player.difficulty ||
  game.difficulty ||
  "Medium";

      const ownedCountries = game.countries.filter(
        (country) =>
          String(country.ownerId) === String(playerId)
      );

      const attackingCountries = ownedCountries.filter(
        (country) => Number(country.soldiers) >= 2
      );

      const reinforcementPool =
        Number(player.reinforcementPool) || 0;

      const neutralAllowed =
        (Number(player.neutralCapturesThisRound) || 0) < 1;

     

const neutralTargets = neutralAllowed
  ? game.countries.filter(
      (country) =>
        country.ownerId === null ||
        country.ownerId === undefined
    )
  : [];

const enemyTargets = game.countries.filter(
  (country) =>
    country.ownerId !== null &&
    country.ownerId !== undefined &&
    String(country.ownerId) !== String(playerId) &&
    Number(country.soldiers) >= 1
);

const targets =
  neutralTargets.length > 0
    ? neutralTargets
    : enemyTargets;

      const personality =
        personalities[playerId] || personalities["ai-3"];

      // Calculate military strength
      const playerStrength = Object.fromEntries(
        game.players.map((item) => [
          item.id,
          game.countries
            .filter(
              (country) =>
                String(country.ownerId) === String(item.id)
            )
            .reduce(
              (total, country) =>
                total + (Number(country.soldiers) || 0),
              0
            ),
        ])
      );

      
const difficultyLevel = String(
  difficulty || "Medium"
).trim().toLowerCase();

const personalityType = {
  "ai-1": "aggressive",
  "ai-2": "defensive",
  "ai-3": "strategic",
}[playerId] || "strategic";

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

function selectEnforcedAttack() {
  if (
    reinforcementPool > 0 ||
    attackingCountries.length === 0
  ) {
    return null;
  }

  // Neutral captures have priority when still available.
  // Their success does not depend on the neutral soldier count.
  if (neutralTargets.length > 0) {
    const attackerCandidates = [...attackingCountries].sort(
      (a, b) =>
        personalityType === "aggressive"
          ? Number(b.soldiers) - Number(a.soldiers)
          : Number(a.soldiers) - Number(b.soldiers)
    );

    const attacker = attackerCandidates[0];

    const defender =
      difficultyLevel === "easy"
        ? neutralTargets[0]
        : [...neutralTargets].sort(
            (a, b) =>
              Number(b.soldiers) - Number(a.soldiers)
          )[0];

    return {
      attacker,
      defender,
      isNeutral: true,
      reason: `${player.name} targeted neutral ${defender.name} to expand without a dice battle.`,
    };
  }

  // Evaluate enemy-owned territories.
  const threshold =
    attackThresholds[difficultyLevel]?.[personalityType] ??
    attackThresholds.medium.strategic;

  const rivalStrengths = game.players
    .filter(
      (item) => String(item.id) !== String(playerId)
    )
    .map((rival) => ({
      id: rival.id,
      strength: playerStrength[rival.id] || 0,
    }));

  const strongestRivalStrength = Math.max(
    0,
    ...rivalStrengths.map((rival) => rival.strength)
  );

  const possibleAttacks = [];

  for (const attacker of attackingCountries) {
    for (const defender of enemyTargets) {
      const availableAttackers =
        Number(attacker.soldiers) - 1;

      const defendingSoldiers =
        Number(defender.soldiers);

      const advantage =
        availableAttackers - defendingSoldiers;

      if (advantage < threshold) continue;

      let score = advantage * 3;

      if (personalityType === "aggressive") {
        score += availableAttackers * 0.4;
      }

      if (personalityType === "defensive") {
        score -= defendingSoldiers * 0.5;
      }

      if (personalityType === "strategic") {
        score += advantage * 0.75;
      }

      // Medium evaluates vulnerable enemy territories.
      if (difficultyLevel === "medium") {
        if (defendingSoldiers <= 2) {
          score += 1.5;
        }
      }

      // Hard evaluates the importance of weakening rivals.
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

  if (possibleAttacks.length === 0) {
    return null;
  }

  // Easy uses a simpler selection process.
  // Medium and Hard compare more strategic information.
  if (difficultyLevel !== "easy") {
    possibleAttacks.sort(
      (a, b) =>
        b.score - a.score ||
        b.advantage - a.advantage
    );
  }

  const best = possibleAttacks[0];

  return {
    attacker: best.attacker,
    defender: best.defender,
    isNeutral: false,
    reason: `${player.name} attacked ${best.defender.name} from ${best.attacker.name} because the attack met its military requirements.`,
  };
}


      // Compact board information
      const board = game.countries.map((country) => ({
        id: country.id,
        name: country.name,
        soldiers: Number(country.soldiers) || 0,
        ownerId: country.ownerId,
      }));

      const userData = {
        npc: {
          id: player.id,
          name: player.name,
          personality: personality.name,
          difficulty: difficulty,
        },

        round: game.round,
        reinforcementPool,
        canMove,

        totalSoldiers: playerStrength[playerId] || 0,

        ownedCountries: ownedCountries.map((country) => ({
          id: country.id,
          name: country.name,
          soldiers: Number(country.soldiers) || 0,
        })),

        attackingCountries: attackingCountries.map((country) => ({
          id: country.id,
          name: country.name,
          soldiers: Number(country.soldiers) || 0,
        })),

        targets: targets.map((country) => ({
          id: country.id,
          name: country.name,
          soldiers: Number(country.soldiers) || 0,
          ownerId: country.ownerId,
        })),

        rivals: game.players
          .filter(
            (item) =>
              String(item.id) !== String(playerId)
          )
          .map((item) => ({
            id: item.id,
            name: item.name,
            totalSoldiers: playerStrength[item.id] || 0,
            countriesControlled: game.countries.filter(
              (country) =>
                String(country.ownerId) === String(item.id)
            ).length,
          })),

        board,
      };

     


const difficultyInstructions =
  difficultyLevel === "easy"
    ? `
DIFFICULTY: EASY — BEGINNER COMMANDER

OBJECTIVE: WIN THE GAME.

- You must always attempt to win.
- Make relatively simple decisions.
- Continue expanding and weakening opponents.
- Prefer straightforward attacks against weaker enemy territories.
- Do not deliberately pass on a valid neutral capture.
- Do not reject a reasonable attack simply because a perfect attack is unavailable.
- You may overlook the best strategic opportunity.
- You may choose a less optimal target from the available valid targets.
- Use basic reinforcement and soldier movement strategies.
- Avoid obviously hopeless attacks.
- Never deliberately sacrifice your entire army or surrender.

Your decisions should be less sophisticated than Medium and Hard,
but you must remain competitive and pursue victory.
`

    : difficultyLevel === "hard"
    ? `
DIFFICULTY: HARD — ADVANCED COMMANDER

OBJECTIVE: WIN THE GAME THROUGH ADVANCED STRATEGY.

- Evaluate the complete battlefield.
- Identify the strongest rival and their vulnerable territories.
- Compare available attacking countries and enemy targets.
- Concentrate soldiers where they provide the greatest advantage.
- Consider conquest rewards when choosing targets.
- Protect territories that are strategically vulnerable.
- Evaluate calculated risks rather than avoiding every challenging battle.
- Allocate reinforcements intelligently.
- Reposition soldiers to prepare future attacks.
- Consider how each decision affects future rounds.
- Avoid wasting soldiers on battles with very poor prospects.

Make sophisticated decisions that improve your chances of winning.
`

    : `
DIFFICULTY: MEDIUM — BALANCED COMMANDER

OBJECTIVE: WIN THE GAME THROUGH BALANCED DECISIONS.

- Compare available attack opportunities.
- Prefer weaker enemy territories.
- Balance attacking and defending.
- Expand into neutral territories when available.
- Strengthen vulnerable countries.
- Allocate reinforcements sensibly.
- Move soldiers when doing so improves your position.
- Avoid unnecessary risks without avoiding every challenging opportunity.
- Consider the strength of competing players.

Make more informed decisions than Easy, while remaining
less sophisticated than Hard.
`;

const systemPrompt = `
You are ${personality.name}, an AI commander playing a Risk-style strategy game.

YOUR OBJECTIVE
Win the game by eliminating rival players and controlling territories.

COMMANDER PERSONALITY
${personality.strategy}

DIFFICULTY
${difficultyInstructions}

PLAN YOUR TURN
Return a complete ordered plan containing as many legal actions as possible, up to 5 actions.
The game will execute the actions in the exact order you provide.

RULES

1. REINFORCEMENTS
- If reinforcementPool is greater than 0, the FIRST action must be "reinforce".
- Allocate ALL available reinforcement soldiers among your own territories.
- The allocation amounts must add up to the entire reinforcementPool.
- Never reinforce another player's territory.
- Never attack before allocating all reinforcements.
- Do not include a reinforcement action if the pool is zero.

2. SOLDIER MOVEMENT
- Move only when canMove is true.
- Move only between territories you own.
- The source must retain at least 1 soldier.
- Plan no more than ONE movement action per turn.
- Prefer moving soldiers before attacking when useful.

3. ATTACKING
- Choose attacking countries only from attackingCountries.
- Choose defending countries only from targets.
- Use the exact IDs supplied in the game state.
- An attacking country must have at least 2 soldiers.
- Plan no more than TWO attacks in one action plan.
- Prefer different targets for multiple attacks.
- Never attack while reinforcements remain unallocated.

4. NEUTRAL TERRITORIES
- Neutral territories are captured automatically without dice.
- Capture no more than ONE neutral territory per round.
- When targets contain neutral territories, prioritise one valid neutral capture.
- Do not plan a second neutral capture.
- The supplied targets list prioritises neutral territories. After a neutral capture, the game will provide an updated state for the next decision.
- Do not include end_turn immediately after a neutral capture.

5. ENDING YOUR TURN

- Every completed action plan must end with "end_turn".
- If you have completed your planned attacks and movement, include "end_turn" as the final action.
- If you have planned TWO attacks, include "end_turn" immediately after the second attack.
- If you have no useful legal attacks or movement remaining, include "end_turn".
- Never end your turn with unallocated reinforcements.
- Do not include "end_turn" immediately after a neutral capture.
- After a neutral capture, allow the game to provide an updated board before deciding the next action.
- "end_turn" must always be the LAST action in a plan.

6. IMPORTANT
- The game engine controls dice, casualties, ownership, conquest rewards and soldier calculations.
- Never calculate or modify battle outcomes.
- Never invent actions, soldiers, territories or IDs.
- The game will validate every action before execution.
- Do not include actions that violate these rules.

OUTPUT FORMAT

Return ONLY one valid JSON object containing an "actions" array.

Example:

{
  "actions": [
    {
      "action": "reinforce",
      "allocations": [
        {"countryId": 1, "amount": 4}
      ]
    },
    {
      "action": "move_soldiers",
      "sourceCountryId": 1,
      "destinationCountryId": 2,
      "amount": 2
    },
    {
      "action": "attack",
      "attackerCountryId": 1,
      "defenderCountryId": 3
    },
    {
  "action": "attack",
  "attackerCountryId": 2,
  "defenderCountryId": 4
},
    {
      "action": "end_turn"
    }
  ]
}

Do not include Markdown or explanations outside the JSON object.
`;

      // Gemini API request
      const requestBody = {
        contents: [
          {
            role: "user",
            parts: [
              {
                text:
                  systemPrompt +
                  "\n\nEvaluate this game state and choose your next action:\n" +
                  JSON.stringify(userData),
              },
            ],
          },
        ],

        generationConfig: {
  responseMimeType: "application/json",
  maxOutputTokens: 500,
  thinkingConfig: {
    thinkingLevel: "minimal",
  },
},
      };

      const geminiUrl =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

     
      // Retry temporary errors, but identify daily quota exhaustion first.
      let geminiResponse;

      for (let attempt = 1; attempt <= 2; attempt++) {
        geminiResponse = await fetch(geminiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify(requestBody),
        });

        // Continue when Gemini responds successfully.
        if (geminiResponse.ok) {
          break;
        }

        const errorText = await geminiResponse.text();

        let errorPayload = null;

        try {
          errorPayload = JSON.parse(errorText);
        } catch {
          errorPayload = null;
        }

        const errorMessage =
          errorPayload?.error?.message || errorText;

        // Only activate JavaScript for confirmed daily quota exhaustion.
        if (
          geminiResponse.status === 429 &&
          isGeminiDailyQuotaExhausted(errorPayload)
        ) {
          return jsonResponse(
            {
              error: "Gemini daily quota exhausted.",
              code: "GEMINI_DAILY_QUOTA_EXHAUSTED",
              fallbackToJavaScript: true,
              details: errorMessage,
            },
            429,
            corsHeaders
          );
        }

        // Other 429 and server errors are temporary failures.
        const shouldRetry =
          geminiResponse.status === 429 ||
          geminiResponse.status === 500 ||
          geminiResponse.status === 502 ||
          geminiResponse.status === 503;

        // Return other errors without activating JavaScript.
        if (!shouldRetry || attempt === 2) {
          return jsonResponse(
            {
              error: "Gemini API temporarily unavailable.",
              code:
                geminiResponse.status === 429
                  ? "GEMINI_TEMPORARY_RATE_LIMIT"
                  : "GEMINI_TEMPORARY_ERROR",
              fallbackToJavaScript: false,
              status: geminiResponse.status,
              details: errorMessage,
            },
            geminiResponse.status === 429 ? 429 : 503,
            corsHeaders
          );
        }

        // Respect Google's retry delay when provided.
        const retryInfo = errorPayload?.error?.details?.find(
          (detail) =>
            detail["@type"]?.includes("RetryInfo")
        );

        const retryMatch = retryInfo?.retryDelay?.match(
          /^([\d.]+)s$/
        );

        const retrySeconds = retryMatch
          ? Math.min(Number(retryMatch[1]) + 0.5, 8)
          : 4;

        console.warn(
          `Gemini temporary error. Retrying in ${retrySeconds} seconds.`,
          errorMessage
        );

        await new Promise((resolve) =>
          setTimeout(resolve, retrySeconds * 1000)
        );
      }

      const result = await geminiResponse.json();

      const usage = result.usageMetadata || {};

console.log("[Gemini Performance]", {
  model: "gemini-3.5-flash-lite",
  inputTokens: usage.promptTokenCount,
  outputTokens: usage.candidatesTokenCount,
  thinkingTokens: usage.thoughtsTokenCount,
  finishReason: result.candidates?.[0]?.finishReason,
});

      const candidate = result.candidates?.[0];

      if (!candidate) {
        throw new Error("Gemini returned no decision candidate.");
      }

      if (candidate.finishReason === "MAX_TOKENS") {
        throw new Error(
          "Gemini reached its output token limit before completing its decision."
        );
      }

      const content = candidate.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim();

      if (!content) {
        throw new Error("Gemini returned an empty decision.");
      }

    // Parse Gemini action plan.
const decision = JSON.parse(content);

// Accept both the new action-plan format and the old single-action format.
const rawActions = Array.isArray(decision.actions)
  ? decision.actions
  : [decision];

if (
  rawActions.length === 0 ||
  rawActions.length > 5
) {
  throw new Error("Gemini returned an invalid action plan.");
}

// Reinforcements must be the first action when soldiers are available.
if (
  reinforcementPool > 0 &&
  rawActions[0]?.action !== "reinforce"
) {
  throw new Error("The action plan must allocate reinforcements first.");
}

const validatedActions = [];

let reinforcementIncluded = false;
let movementIncluded = false;
let attackCount = 0;
let neutralAttackIncluded = false;
let endTurnIncluded = false;

for (let index = 0; index < rawActions.length; index++) {
  const item = rawActions[index];

  if (!item || typeof item !== "object") {
    throw new Error("Gemini returned an invalid action.");
  }

  const reason = String(
    item.reason || decision.reason || "Strategic decision."
  );

  // REINFORCEMENTS
  if (item.action === "reinforce") {
    if (
      index !== 0 ||
      reinforcementIncluded ||
      reinforcementPool <= 0 ||
      !Array.isArray(item.allocations)
    ) {
      throw new Error("Invalid reinforcement action.");
    }

    const allocations = new Map();

    for (const allocation of item.allocations) {
      const country = ownedCountries.find(
        (owned) =>
          String(owned.id) === String(allocation.countryId)
      );

      if (
        !country ||
        !Number.isInteger(allocation.amount) ||
        allocation.amount <= 0
      ) {
        throw new Error("Invalid reinforcement allocation.");
      }

      const key = String(country.id);
      const existing = allocations.get(key);

      allocations.set(key, {
        countryId: country.id,
        amount: (existing?.amount || 0) + allocation.amount,
      });
    }

    const allocationList = [...allocations.values()];

    const total = allocationList.reduce(
      (sum, allocation) => sum + allocation.amount,
      0
    );

    if (total !== reinforcementPool) {
      throw new Error("Reinforcement allocation total is incorrect.");
    }

    validatedActions.push({
      action: "reinforce",
      allocations: allocationList,
      reason,
    });

    reinforcementIncluded = true;
    continue;
  }

  // MOVEMENT
  if (item.action === "move_soldiers") {
    const source = ownedCountries.find(
      (country) =>
        String(country.id) === String(item.sourceCountryId)
    );

    const destination = ownedCountries.find(
      (country) =>
        String(country.id) === String(item.destinationCountryId)
    );

    if (
      movementIncluded ||
      !canMove ||
      !source ||
      !destination ||
      String(source.id) === String(destination.id) ||
      !Number.isInteger(item.amount) ||
      item.amount <= 0 ||
      item.amount >= Number(source.soldiers)
    ) {
      throw new Error("Invalid soldier movement.");
    }

    validatedActions.push({
      action: "move_soldiers",
      sourceCountryId: source.id,
      destinationCountryId: destination.id,
      amount: item.amount,
      reason,
    });

    movementIncluded = true;
    continue;
  }

  // ATTACK
  if (item.action === "attack") {
    if (
      (reinforcementPool > 0 && !reinforcementIncluded) ||
      attackCount >= 2
    ) {
      throw new Error("Invalid attack sequence.");
    }

    const attacker = attackingCountries.find(
      (country) =>
        String(country.id) === String(item.attackerCountryId)
    );

    const defender = targets.find(
      (country) =>
        String(country.id) === String(item.defenderCountryId)
    );

    if (!attacker || !defender) {
      throw new Error("Gemini selected an invalid attack.");
    }

    const isNeutral =
      defender.ownerId === null ||
      defender.ownerId === undefined;

    if (isNeutral) {
      if (
        !neutralAllowed ||
        neutralAttackIncluded
      ) {
        throw new Error("The neutral capture limit has been reached.");
      }

      neutralAttackIncluded = true;
    }

    validatedActions.push({
      action: "attack",
      attackerCountryId: attacker.id,
      defenderCountryId: defender.id,
      reason,
    });

    attackCount++;
    continue;
  }

  // END TURN
  if (item.action === "end_turn") {
    if (
      index !== rawActions.length - 1 ||
      endTurnIncluded ||
      (reinforcementPool > 0 && !reinforcementIncluded)
    ) {
      throw new Error("Invalid end-turn action.");
    }

    validatedActions.push({
      action: "end_turn",
      reason,
    });

    endTurnIncluded = true;
    continue;
  }

  throw new Error(`Unsupported NPC action: ${item.action}`);
}
// Automatically finish the plan unless a neutral capture
// requires an updated game state first.
if (!neutralAttackIncluded && !endTurnIncluded) {
  validatedActions.push({
    action: "end_turn",
    reason: "The planned actions are complete.",
  });
}

// Return the first action in the old response format as well.
// This keeps the existing App.jsx compatible until its update.
const firstAction = validatedActions[0];

return jsonResponse(
  {
    ...firstAction,
    actions: validatedActions,
    personality: personality.name,
    source: "gemini",
  },
  200,
  corsHeaders
);
    
    } catch (error) {
      console.error("NPC decision error:", error);

      return jsonResponse(
        {
          error: "NPC decision failed",
          details:
            error instanceof Error
              ? error.message
              : String(error),
        },
        500,
        corsHeaders
      );
    }
  },
};
