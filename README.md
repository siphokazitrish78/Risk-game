# Risk-game
This is a prototype of Risk which is a classic turn-based strategy board game where 2 to 6 players compete to conquer the world on a map.



## 1. Project Overview

RISK is a single-player, browser-based strategy game inspired by the classic Risk board game. Players compete against AI-controlled opponents to capture territories, strengthen their armies and dominate the battlefield.

The application is developed using React and Vite, with Firebase integration for authentication, game data storage and leaderboard functionality. AI capabilities are used to enhance the gameplay experience through dynamic battle commentary and AI opponent decision-making.

## 2. Accessing the Deployed Application

The game is hosted on Firebase Hosting and can be accessed through the following link:

**Live Application:** https://riskgame-48.web.app/

Users can:
- Open the website using a modern web browser.
- Access the game's homepage.
- Register or sign in.
- Start a new game and follow the on-screen instructions.

An internet connection is required for the deployed application and its Firebase-dependent features.

## 3. Technologies Used

The application uses the following technologies:

| Technology | Purpose |
|---|---|
| React.js | Builds the user interface and manages game interactions. |
| Vite | Provides the development environment and application build tools. |
| JavaScript | Implements game mechanics and application functionality. |
| CSS | Handles visual design and responsive layout. |
| Firebase Authentication | Supports user authentication. |
| Firebase Realtime Database | Stores saved games and leaderboard information. |
| Firebase AI Logic / Gemini | Supports AI-generated battle commentary, when configured. |
| Cloudflare Workers | Supports the separately configured AI opponent service, if enabled. |

## 4. Main Game Features

- Single-player gameplay against three AI opponents.
- Selection of a starting country.
- Multiple difficulty levels.
- Ten territories available on the battlefield:
  - China
  - South Africa
  - Egypt
  - Germany
  - Russia
  - Kazakhstan
  - Spain
  - USA
  - Mongolia
  - Greece
- Turn-based gameplay with attack and defence mechanics.
- Dice-based battles between opposing territories.
- Automatic capture of neutral territories.
- Soldier reinforcements based on territories controlled.
- Territory ownership and soldier allocation.
- Battle history and dice outcome notifications.
- AI opponent decision-making.
- Game saving and loading through Firebase.
- Leaderboard functionality.
- Responsive battlefield interface.

## 5. How to Play

1. Open the deployed website.
2. Register or sign in.
3. Select **New Game**.
4. Choose your starting country and difficulty level.
5. Enter the War Room.
6. Select territories and launch attacks using the available controls.
7. Manage soldiers, capture territories and compete against the AI opponents.
8. Continue until the victory or defeat conditions are reached.

### 5.1 Understanding the War Room

After starting a game, the player is taken to the War Room, which serves as the main gameplay interface.

The War Room contains several important elements:

- **Battlefield Map:** Displays the ten territories available in the game. Each territory represents a country that can be owned, defended or attacked.
- **Territory Ownership:** Territories are visually distinguished using different colours to identify which player controls them.
- **Soldier Counters:** Display the number of soldiers stationed in each territory.
- **Player Information:** Shows information about the players and the territories they control.
- **Round Indicator:** Displays the current round of gameplay.
- **Battle Commentary and History:** Provides updates about battles, soldier movements, territory captures and other important game events.
- **Dice Outcome Popup:** Displays the dice results when a battle takes place.

### 5.2 Understanding Player Turns

The game follows a turn-based structure. Players take turns performing actions on the battlefield.

During the human player's turn, the player can:

- Select territories to attack.
- Roll dice to resolve battles against enemy territories.
- Capture neutral territories.
- End their attacking turn after completing their actions.

After the human player finishes their turn, the AI opponents take their turns automatically.

Each AI opponent makes decisions based on the current battlefield situation and the selected difficulty level.

### 5.3 Attacking an Enemy Territory

To initiate an attack:

1. Select one of your territories on the battlefield to use as the attacking territory.
2. Select an eligible enemy territory as the defending territory.
3. Ensure that your attacking territory has at least two soldiers. One soldier must remain behind to defend the territory.
4. Select **Roll Dice** to resolve the battle.

The game automatically determines the number of dice rolled by the attacker and defender according to the available soldiers.

### 5.4 Understanding Dice Outcomes

Battles are resolved by comparing the attacker's and defender's dice results.

The dice are arranged from highest to lowest, and corresponding dice are compared.

The following rules determine the outcome:

- If the attacker's dice result is higher than the defender's, the defender loses one soldier.
- If the defender's dice result is higher than the attacker's, the attacker loses one soldier.
- If both players roll the same number, the defender wins the comparison and the attacker loses one soldier.
- These comparisons continue for the available dice pairs.

After the battle, the game updates the soldier counts in both territories.

The dice outcome popup displays the results, while the battle commentary provides information about the battle outcome and casualties.

### 5.5 Capturing an Enemy Territory

An enemy territory can be captured when its defending soldiers are eliminated and the attacker has sufficient soldiers remaining to occupy it.

When a territory is successfully conquered:

1. Ownership of the territory changes to the attacking player.
2. The territory's colour changes to represent its new owner.
3. Soldiers are allocated to the conquered territory according to the game's conquest rules.
4. The battlefield and player statistics are updated.

## 6. Firebase and Data Storage

Firebase Authentication manages user authentication, while Firebase Realtime Database stores game-related information such as saved games and leaderboard data.

The application uses the Firebase project configured for RISK.

Firebase-dependent features require an internet connection and appropriate database security permissions.

## 7. Project Setup and Installation

To run the project locally:

### Prerequisites

- Node.js installed.
- npm package manager.
- Git installed.
- A code editor such as Visual Studio Code.

### Installation Steps

1. Clone the repository:

   ```bash
   git clone YOUR_GITHUB_REPOSITORY_URL
   ```

2. Navigate into the project directory:

   ```bash
   cd YOUR_PROJECT_FOLDER
   ```

3. Install the project dependencies:

   ```bash
   npm install
   ```

4. Configure the required Firebase environment variables and other service credentials.

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open the local URL provided by Vite in your browser.

### Building for Production
To generate a production build, run:

```bash
npm run build
```

### 7.1 AI Opponent Personalities

Each AI opponent has a distinct personality that influences its strategic decisions, attacking behaviour and defensive approach during gameplay.

**1. Strategic AI**

The Strategic AI focuses on making calculated decisions based on the current battlefield situation. It evaluates territory ownership, available soldiers and potential opportunities before deciding on its next move.

Its approach includes:
- Analysing the battlefield before attacking.
- Identifying vulnerable enemy territories.
- Balancing attacking and defensive strategies.
- Prioritising moves that provide long-term advantages.
- Making calculated decisions to expand territory control.

**2. Aggressive AI**

The Aggressive AI adopts an offensive approach, prioritising attacks and territorial expansion. It actively looks for opportunities to weaken opponents and capture their territories.

Its approach includes:
- Prioritising attacks against enemy territories.
- Seeking opportunities to eliminate opposing soldiers.
- Expanding territory ownership through continuous attacks.
- Targeting vulnerable opponents.
- Applying pressure to other players through offensive gameplay.

**3. Defensive AI**

The Defensive AI prioritises protecting its territories and maintaining a strong battlefield position. It focuses on minimising losses and strengthening its defences before engaging in attacks.

Its approach includes:
- Prioritising the protection of owned territories.
- Maintaining sufficient soldiers for defence.
- Avoiding unnecessary attacks.
- Strengthening vulnerable territories.
- Making cautious decisions to preserve territory ownership.

These three personalities create different opponent behaviours, making each game more dynamic and requiring players to adapt their strategies depending on the AI opponents they face.


## 8. Project Objectives

The main objectives of the project are to:

- Develop an interactive browser-based strategy game.
- Implement AI-controlled opponents with decision-making capabilities.
- Apply programming concepts to game mechanics and player interactions.
- Integrate Firebase for authentication and data management.
- Provide an engaging and responsive user experience.
- Demonstrate the practical application of modern web development technologies.

## 9. Deployment

The application is deployed using Firebase Hosting.

**Live Application:** https://riskgame-48.web.app/

## 10. Developer Information

**Project Name:** RISK – Strategy Board Game

**Project Type:** Web-Based Strategy Game

**Development Stack:** React, Vite, JavaScript and Firebase

**Repository:** YOUR_GITHUB_REPOSITORY_URL
