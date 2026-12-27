# Risk-game and game instructions
This is a prototype of Risk which is a classic turn-based strategy board game where 2 to 6 players compete to conquer the world on a map.

RISK – Strategy Board Game
1. Project Overview
RISK is a single-player, browser-based strategy game inspired by the classic Risk board game. Players compete against AI-controlled opponents to capture territories, strengthen their armies and dominate the battlefield.
The application is developed using React and Vite, with Firebase integration for authentication, game data storage and leaderboard functionality. AI capabilities are used to enhance the gameplay experience with dynamic battle commentary.

2. Accessing the Deployed Application
•	The game is hosted on Firebase Hosting and can be accessed through the following link:
•	Live application: https://riskgame-48.web.app/ 
•	Users can:
2.1.	Open the website using a modern web browser.
2.2	Access the game's homepage.
2.3.	Register or sign in.
2.4.	Start a new game and follow the on-screen instructions.
2.5.	An internet connection is required for the deployed application and its Firebase-dependent features.

   
3. Technologies Used
The application uses the following technologies:
•	React.js – Builds the user interface and manages game interactions.
•	Vite – Provides the development environment and application build tools.
•	JavaScript – Implements the game mechanics and application functionality.
•	CSS – Handles the visual design and responsive layout.
•	Firebase Authentication – Supports user authentication.
•	Firebase Realtime Database – Stores saved games and leaderboard information.
•	Firebase AI Logic / Gemini – Supports AI-generated battle commentary, when configured.
•	Cloudflare Workers – Supports the separately configured AI opponent service, if enabled.


4. Running the Application Locally
•	The deployed website can be accessed directly. However, developers who want to run or modify the source code can follow these instructions.
•	Prerequisites
•	Node.js installed.
•	npm installed.
•	Visual Studio Code or another code editor.
•	Access to the Firebase project configuration.
•	Step 1: Obtain the project files
•	Download or extract the supplied project ZIP file.
•	Step 2: Open the project
•	Open the main project folder in Visual Studio Code. Ensure that the folder contains package.json.
•	Step 3: Install dependencies
•	Open the VS Code terminal and execute:
•	npm install
•	Step 4: Configure Firebase
•	Check the Firebase configuration in:
•	src/Firebase.js
•	Ensure that it points to the correct Firebase project and that the required Firebase services are enabled.
•	Step 5: Start the development server
•	Execute:
•	npm run dev
•	Vite will display a local development URL, usually:
•	http://localhost:5173
•	Open the displayed URL in your browser to access the locally running game.
•	Step 6: Stop the development server
•	Press Ctrl + C in the terminal.


5. Main Game Features
•	Single-player gameplay against three AI opponents.
•	Selection of a starting country.
•	Multiple difficulty levels.
•	Ten territories available on the battlefield:
o	China
o	South Africa
o	Egypt
o	Germany
o	Russia
o	Kazakhstan
o	Spain
o	USA
o	Mongolia
o	Greece

•	Turn-based gameplay with attack and defence mechanics.
•	Dice-based battles between opposing territories.
•	Automatic capture of neutral territories.
•	Soldier reinforcements based on territories controlled.
•	Territory ownership and soldier allocation.
•	Battle history and dice outcome notifications.
•	AI opponent decision-making.
•	Game saving and loading through Firebase.
•	Leaderboard functionality.
•	Responsive battlefield interface.

6. How to Play
Open the deployed website.
Register or sign in.
Select New Game.
Choose your starting country and difficulty level.
Enter the War Room.
Select territories and launch attacks using the available controls.
Manage soldiers, capture territories and compete against the AI opponents.
Continue until the victory or defeat conditions are reached.

6.1 Understanding the War Room
After starting a game, the player is taken to the War Room, which serves as the main gameplay interface.
The War Room contains several important elements:
•	Battlefield Map: Displays the ten territories available in the game. Each territory represents a country that can be owned, defended or attacked.
•	Territory Ownership: Territories are visually distinguished using different colours to identify which player controls them.
•	Soldier Counters: Display the number of soldiers stationed in each territory.
•	Player Information: Shows information about the players and the territories they control.
•	Round Indicator: Displays the current round of gameplay.
•	Battle Commentary and History: Provides updates about battles, soldier movements, territory captures and other important game events.
•	Dice Outcome Popup: Displays the dice results when a battle takes place.

6.2 Understanding Player Turns
•	The game follows a turn-based structure. Players take turns performing actions on the battlefield.
•	During the human player's turn, the player can:
•	Select territories to attack.
•	Roll dice to resolve battles against enemy territories.
•	Capture neutral territories.
•	End their attacking turn when they have completed their actions.
•	After the human player finishes their turn, the AI opponents take their turns automatically.
•	Each AI opponent makes decisions based on the current battlefield situation and the selected difficulty level.

6.3 Attacking an Enemy Territory
To initiate an attack:
1.	Select one of your territories on the battlefield to use as the attacking territory.
2.	Select an eligible enemy territory as the defending territory.
3.	Ensure that your attacking territory has at least two soldiers. One soldier must remain behind to defend the territory.
4.	Select Roll Dice to resolve the battle.
The game automatically determines the number of dice rolled by the attacker and defender according to the available soldiers.

6.4 Understanding Dice Outcomes
•	Battles are resolved by comparing the attacker's and defender's dice results.
•	The dice are arranged from highest to lowest, and corresponding dice are compared.
•	The following rules determine the outcome:
•	If the attacker's dice result is higher than the defender's, the defender loses one soldier.
•	If the defender's dice result is higher than the attacker's, the attacker loses one soldier.
•	If both players roll the same number, the defender wins the comparison and the attacker loses one soldier.
•	These comparisons continue for the available dice pairs.
•	After the battle, the game updates the soldier counts in both territories.
•	The dice outcome popup displays the results, while the battle commentary provides information about the battle outcome and casualties.

6.5 Capturing an Enemy Territory
An enemy territory can be captured when its defending soldiers are eliminated and the attacker has sufficient soldiers remaining to occupy it.
When a territory is successfully conquered:
1.	Ownership of the territory changes to the attacking player.
2.	The territory's colour changes to represent its new owner.
3.	Soldiers are allocated to the conquered territory according to the game's conquest rules
4.	The battlefield and player statistics are updated.
7. Firebase and Data Storage
Firebase Authentication manages user authentication, while Firebase Realtime Database stores game-related information such as saved games and leaderboard data.
The application uses the Firebase project configured for R RISK. Firebase-dependent features require an internet connection and appropriate database security permissions.

7. Troubleshooting
The game does not load:
- Check your internet connection.
- Refresh the website.
- Try opening the application in another modern browser.
Local application does not start:
- Ensure that you are in the project root directory.
- Run npm install.
- Run npm run dev.
Firebase errors:
- Check src/Firebase.js.
- Confirm that the required Firebase services are enabled.
- Check the browser console for errors.

