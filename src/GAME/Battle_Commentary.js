
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
} from "firebase/ai";

import { auth } from "../Firebase.js";

// Reuse the Firebase app already connected to your project.
const ai = getAI(auth.app, {
  backend: new GoogleAIBackend(),
});

const model = getGenerativeModel(ai, {
  model: "gemini-3.8-flash",
  generationConfig: {
    temperature: 0.9,
    maxOutputTokens: 120,
  },
});

export async function generateBattleCommentary(battleData) {
  const prompt = `
You are the live battlefield commentator for a Risk strategy game.

Write a short, exciting, natural commentary about the battle
that has just happened.

Use ONLY the battle facts supplied below.
Never invent dice rolls, casualties, soldiers, or conquests.
Do not make game decisions or change game state.

Vary your wording so that battles do not all sound the same.
Describe the action dramatically but keep the facts accurate.
Use 1 to 3 sentences.

Battle facts:
${JSON.stringify(battleData)}
`;

  try {
    const result = await model.generateContent(prompt);
    const commentary = result.response.text()?.trim();

    if (commentary) {
      return commentary;
    }

    throw new Error("Gemini returned an empty commentary.");
  } catch (error) {
    console.error("LLM commentary error:", error);

    // Fallback keeps the game playable if the AI service fails.
    return `${battleData.attackerName} attacked ${
      battleData.defenderName
    }. Attack dice: [${(battleData.attackerRolls ?? []).join(", ")}]. ` +
      `Defence dice: [${(battleData.defenderRolls ?? []).join(", ")}]. ` +
      (battleData.conquered
        ? `${battleData.defenderName} was conquered!`
        : "The battle has ended.");
  }
}
