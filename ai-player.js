class AIPlayer {
  constructor(gameboy, options = {}) {
    this.gameboy = gameboy;
    this.isActive = false;
    this.interval = null;
    this.instructions = options.instructions || "Play the game intelligently.";
    this.captureInterval = options.captureInterval || 7000; // 7 seconds default
    this.conversationHistory = [];
    this.processingActions = false;
    
    // Game templates storage
    this.gameTemplates = {};
    this.currentGameTemplate = null;
    this.detectingGame = false;
    
    // Enhanced cognitive architecture
    this.gameMemory = {
      // Game state tracking
      states: [],                // Screenshots with timestamps and metadata
      currentLocation: null,     // Current perceived location in game
      worldModel: {              // Spatial understanding of the game world
        knownLocations: {},      // Mapped locations with coordinates/descriptions
        connections: {},         // How locations connect to each other
        obstacles: {},           // Known obstacles and how to overcome them
        interactables: {}        // Objects that can be interacted with
      },
      
      // Goal and planning system
      goals: {
        primary: null,           // Main objective (complete the game)
        secondary: [],           // Intermediate objectives (reach specific area, acquire key item)
        tertiary: [],            // Immediate tasks (talk to NPC, defeat enemy)
        completed: [],           // Successfully achieved goals
        failed: [],              // Failed goals with reason for failure
        pending: []              // Goals identified but not yet attempted
      },
      
      // Action and learning systems
      actions: {
        history: [],             // Chronological history of all actions
        effective: {},           // Actions that produced positive outcomes by context
        ineffective: {},         // Actions that produced negative outcomes by context
        pending: [],             // Actions queued for execution
        sequences: {},           // Effective sequences of actions by context
        stuckBreakers: []        // Special actions that have helped when stuck
      },
      
      // Knowledge representation
      gameKnowledge: {
        itemLocations: {},       // Where important items were found
        mechanics: {},           // Understood game mechanics
        triggers: {},            // Events that trigger game state changes
        enemyPatterns: {},       // Observed enemy behaviors
        puzzleSolutions: {}      // Solutions to encountered puzzles
      },
      
      // Pattern recognition
      patterns: {
        detected: {},            // Patterns detected in gameplay
        repeating: {},           // Repeatedly occurring patterns
        avoidance: {},           // Patterns to avoid (lead to failure)
        reinforcement: {}        // Patterns to reinforce (lead to success)
      },
      
      // Enhanced object recognition
      objectMemory: {
        knownObjects: {},        // Objects recognized with their visual signatures
        interactableObjects: {}, // Objects that can be interacted with (NPCs, items, etc.)
        regions: {},             // Game map regions with exploration status
        gridHistory: {},         // Grid-based history of exploration
      },
      
      // Performance metrics
      metrics: {
        exploration: 0,          // How much of the game has been explored
        progress: 0,             // Overall progress toward game completion
        stuckCount: 0,           // Number of times gotten stuck
        recoveryRate: 0,         // How often successfully recovered from stuck states
        lastProgressTime: Date.now(),
        actionSuccessRate: {},   // Success rate of different action types
        actionCount: 0           // Total actions performed
      }
    };
    
    // Configuration
    this.config = {
      maxStates: 20,             // Max number of full state snapshots to keep
      maxActions: 200,           // Max number of actions to remember
      maxConversationHistory: 8, // Max exchanges to keep in conversation history
      explorationRate: 0.3,      // Chance to try new actions instead of proven ones
      adaptiveExploration: true, // Adjust exploration rate based on success
      explorationDecay: 0.95,    // How quickly to reduce exploration after success
      stuckThreshold: 3,         // How many similar states before considered stuck
      patternLength: 5,          // Length of action sequences to consider patterns
      learningRate: 0.1,         // How quickly to adapt to new information
      maxLogEntries: 10,         // UI log display limit
      gridSize: 8,               // Size of grid for object recognition
      objectMemorySize: 50,      // Max number of objects to remember
      goalPriorities: {
        primary: 10,             // Weight for primary goal 
        secondary: 5,            // Weight for secondary goals
        tertiary: 1              // Weight for tertiary goals
      },
      featureExtraction: true    // Extract features from screenshots for better comparison
    };
    
    // UI tracking
    this.uiState = {
      actionHistory: [],
      thoughtLog: [],
      currentAnalysis: "",
      objectLibrary: {},         // Visual library of recognized objects
      lastScreenshot: null,
      statusMessages: [],
      regionMap: null,           // Visual representation of explored regions
    };
    
    // Initialize the planning system
    this.planner = {
      createPlan: this.createPlan.bind(this),
      executePlan: this.executePlan.bind(this),
      evaluatePlan: this.evaluatePlan.bind(this),
      adjustPlan: this.adjustPlan.bind(this)
    };
    
    // Initialize object recognition system
    this.objectRecognition = {
      gridifyScreen: this.gridifyScreen.bind(this),
      recognizeObjects: this.recognizeObjects.bind(this),
      updateObjectLibrary: this.updateObjectLibrary.bind(this),
      compareObjects: this.compareObjects.bind(this)
    };
    
    // Register the Pokemon Red template if provided in options
    this.registerDefaultTemplates();
  }
  
  // Register default game templates
  registerDefaultTemplates() {
    // Register Pokemon Red template
    const pokemonRedTemplate = {
      "start_location": {
        "map": "PlayerHouse2F",
        "position": {
          "x": 4,
          "y": 3
        },
        "description": "Player starts in their bedroom in Pallet Town, upstairs (2F)."
      },
      "initial_actions": [
        {
          "optional": true,
          "interaction": "PC",
          "tile": {
            "x": 1,
            "y": 0
          },
          "interaction_type": "Press A facing the PC",
          "menu_navigation": [
            "Turn on PC",
            "Choose 'Withdraw Item'",
            "Withdraw 'Potion'"
          ],
          "note": "The PC contains a Potion that can help in early battles."
        }
      ],
      "navigate_to_stairs": {
        "movement_instruction": "Move down to bottom-middle of the room.",
        "stairs_tile": {
          "x": 4,
          "y": 7
        },
        "tile_type": "Warp Tile - Stairs",
        "interaction": "Step onto the stairs tile. No button press needed.",
        "result": "Automatically transition to PlayerHouse1F (downstairs)."
      },
      "first_floor": {
        "map": "PlayerHouse1F",
        "description": "Player arrives downstairs in the living room/kitchen area.",
        "npc_present": "Mom",
        "optional_interaction": {
          "npc": "Mom",
          "interaction_type": "Face and press A",
          "dialogue": [
            "Mom: Right. All boys leave home someday. It said so on TV.",
            "Mom: Professor Oak, next door, is looking for you."
          ]
        },
        "navigate_to_exit": {
          "movement_instruction": "Move downward toward the door at the bottom center of the room.",
          "door_tile": {
            "x": 4,
            "y": 7
          },
          "tile_type": "Warp Tile - Door",
          "interaction": "Step onto the door tile. No button press needed.",
          "result": "Automatically exit the house to Pallet Town."
        }
      },
      "pallet_town_outdoors": {
        "description": "Player is now outside in Pallet Town.",
        "movement_instruction": "Move north past the neighboring houses.",
        "grass_warning": "At the very top of Pallet Town is Route 1. If you step into the tall grass, a scripted event will trigger.",
        "grass_trigger_tile": {
          "x_range": "2-6",
          "y": 0
        },
        "script_trigger": {
          "condition": "player_has_no_pokemon",
          "event": {
            "npc_spawn": "Professor Oak",
            "dialogue": [
              "Hey! Wait! Don't go out!",
              "It's unsafe! Wild Pokémon live in tall grass!",
              "You need your own Pokémon for your protection.",
              "I know! Here, come with me!"
            ],
            "action": "Oak walks to player, leads player back to Oak's Lab."
          }
        }
      },
      "oak_lab_event": {
        "location": "Oak's Lab",
        "description": "Inside the lab are Oak, your Rival, and three Poké Balls on a table.",
        "starter_table": [
          {
            "pokeball_position": {
              "left_ball": "Bulbasaur"
            },
            "dialogue": [
              "Oak: You can have one! Go on, choose!"
            ]
          },
          {
            "pokeball_position": {
              "center_ball": "Charmander"
            },
            "dialogue": [
              "Oak: You can have one! Go on, choose!"
            ]
          },
          {
            "pokeball_position": {
              "right_ball": "Squirtle"
            },
            "dialogue": [
              "Oak: You can have one! Go on, choose!"
            ]
          }
        ],
        "interaction_instructions": "Face a Poké Ball and press A to inspect.",
        "choice_mechanics": {
          "dialogue_before_choice": "Oak: So! You want the [Pokémon Name]?",
          "confirmation_prompt": "Are you sure you want [Pokémon Name]?",
          "yes_result": {
            "give_pokemon": true,
            "set_flag": "starter_chosen",
            "rival_reacts": "Rival will take the type-advantageous Pokémon.",
            "next_event": "Rival challenges you to a battle inside lab."
          },
          "no_result": {
            "cancel": "Return to choosing a Poké Ball."
          }
        }
      }
    };
    
    this.registerGameTemplate("POKEMON RED", pokemonRedTemplate);
  }
  
  // Method to register a game template
  registerGameTemplate(gameName, templateData) {
    if (!gameName) return false;
    
    gameName = gameName.toUpperCase();
    try {
      if (typeof templateData === 'string') {
        templateData = JSON.parse(templateData);
      }
      this.gameTemplates[gameName] = templateData;
      this.logAction(`Registered template for ${gameName}`);
      return true;
    } catch (e) {
      this.logAction(`Failed to register template for ${gameName}: ${e.message}`, "error");
      return false;
    }
  }
  
  // Method to set current game
  setGame(gameName) {
    if (!gameName) return false;
    
    gameName = gameName.toUpperCase();
    if (this.gameTemplates[gameName]) {
      this.currentGameTemplate = this.gameTemplates[gameName];
      this.logAction(`Loaded game template for ${gameName}`, "success");
      
      // Set appropriate goals based on the template
      this.initializeGoalsFromTemplate();
      
      this.updateLogDisplay();
      return true;
    }
    
    this.logAction(`No template found for game: ${gameName}`, "warning");
    return false;
  }
  
  // Initialize goals based on the current template
  initializeGoalsFromTemplate() {
    if (!this.currentGameTemplate) return;
    
    // Set primary goal
    this.gameMemory.goals.primary = {
      type: "complete_game",
      description: "Complete the game's main objective",
      createdAt: Date.now(),
      status: "active",
      progress: 0
    };
    
    // Set secondary goals based on template sections
    const secondaryGoals = [];
    
    // Create a goal for each major section in the template
    if (this.currentGameTemplate.navigate_to_stairs) {
      secondaryGoals.push({
        type: "navigate",
        description: "Go downstairs from bedroom",
        createdAt: Date.now(),
        status: "active",
        target: "stairs",
        instructions: this.currentGameTemplate.navigate_to_stairs.movement_instruction,
        progress: 0
      });
    }
    
    if (this.currentGameTemplate.first_floor) {
      secondaryGoals.push({
        type: "exit_house",
        description: "Exit house to town",
        createdAt: Date.now(),
        status: "pending",
        target: "house_exit",
        instructions: this.currentGameTemplate.first_floor.navigate_to_exit.movement_instruction,
        progress: 0,
        prerequisite: "navigate" // Requires completion of the navigate goal
      });
    }
    
    if (this.currentGameTemplate.pallet_town_outdoors) {
      secondaryGoals.push({
        type: "trigger_oak",
        description: "Trigger Professor Oak encounter",
        createdAt: Date.now(),
        status: "pending",
        target: "grass_edge",
        instructions: this.currentGameTemplate.pallet_town_outdoors.movement_instruction,
        progress: 0,
        prerequisite: "exit_house" // Requires exiting the house
      });
    }
    
    if (this.currentGameTemplate.oak_lab_event) {
      secondaryGoals.push({
        type: "choose_starter",
        description: "Choose a starter Pokémon",
        createdAt: Date.now(),
        status: "pending",
        target: "pokeball",
        instructions: this.currentGameTemplate.oak_lab_event.interaction_instructions,
        progress: 0,
        prerequisite: "trigger_oak" // Requires Oak encounter
      });
    }
    
    this.gameMemory.goals.secondary = secondaryGoals;
    
    // Create initial tertiary goals (immediate tasks)
    this.updateTertiaryGoals();
  }
  
  // Update tertiary goals based on active secondary goals
  updateTertiaryGoals() {
    // Clear current tertiary goals
    this.gameMemory.goals.tertiary = [];
    
    // Find the first active secondary goal
    const activeSecondaryGoal = this.gameMemory.goals.secondary.find(
      goal => goal.status === "active"
    );
    
    if (!activeSecondaryGoal) {
      // If no active secondary goal, check if any can be activated
      const pendingGoal = this.gameMemory.goals.secondary.find(
        goal => goal.status === "pending" && this.canActivateGoal(goal)
      );
      
      if (pendingGoal) {
        pendingGoal.status = "active";
        this.updateTertiaryGoals(); // Recursive call now that we have an active goal
        return;
      } else {
        // No activatable goals, set a default exploration tertiary goal
        this.gameMemory.goals.tertiary.push({
          type: "explore",
          description: "Explore current area to find next objective",
          createdAt: Date.now(),
          status: "active",
          progress: 0
        });
        return;
      }
    }
    
    // Create tertiary goals based on the active secondary goal
    switch (activeSecondaryGoal.type) {
      case "navigate":
        // Create navigation sub-tasks
        this.gameMemory.goals.tertiary.push({
          type: "move_down",
          description: "Move down toward the stairs",
          createdAt: Date.now(),
          status: "active",
          progress: 0,
          parentGoal: activeSecondaryGoal.type
        });
        break;
        
      case "exit_house":
        this.gameMemory.goals.tertiary.push({
          type: "move_down",
          description: "Move down toward the house exit",
          createdAt: Date.now(),
          status: "active",
          progress: 0,
          parentGoal: activeSecondaryGoal.type
        });
        break;
        
      case "trigger_oak":
        this.gameMemory.goals.tertiary.push({
          type: "move_up",
          description: "Move up toward Route 1",
          createdAt: Date.now(),
          status: "active",
          progress: 0,
          parentGoal: activeSecondaryGoal.type
        });
        break;
        
      case "choose_starter":
        this.gameMemory.goals.tertiary.push({
          type: "interact",
          description: "Approach and select a starter Pokémon",
          createdAt: Date.now(),
          status: "active",
          progress: 0,
          parentGoal: activeSecondaryGoal.type
        });
        break;
        
      default:
        // Generic exploration task if we don't recognize the secondary goal
        this.gameMemory.goals.tertiary.push({
          type: "explore",
          description: "Explore the area to progress toward: " + activeSecondaryGoal.description,
          createdAt: Date.now(),
          status: "active",
          progress: 0,
          parentGoal: activeSecondaryGoal.type
        });
    }
  }
  
  // Check if a goal can be activated based on prerequisites
  canActivateGoal(goal) {
    if (!goal.prerequisite) return true;
    
    // Check if the prerequisite goal is completed
    return this.gameMemory.goals.completed.some(
      completedGoal => completedGoal.type === goal.prerequisite
    );
  }
  
  // Method to attempt to detect the current game
  detectGame() {
    if (this.detectingGame) return;
    
    this.detectingGame = true;
    try {
      // Try to get game name from gameboy
      const gameName = this.gameboy.cpu?.getGameName?.();
      if (!gameName) return null;
      
      // Check for known games
      if (gameName.toUpperCase().includes("POKEMON") && 
          gameName.toUpperCase().includes("RED")) {
        this.detectingGame = false;
        return "POKEMON RED";
      }
      
      this.detectingGame = false;
      return null;
    } catch (e) {
      this.detectingGame = false;
      console.error("Error detecting game:", e);
      return null;
    }
  }
  
  // Core AI functionality
  toggle(enable) {
    if (enable === undefined) {
      enable = !this.isActive;
    }
    
    if (enable && !this.isActive) {
      this.isActive = true;
      this.logAction("AI Player activated with instructions: " + this.instructions);
      this.startCapturing();
      this.updateLogDisplay();
    } else if (!enable && this.isActive) {
      this.isActive = false;
      this.logAction("AI Player deactivated");
      this.stopCapturing();
      this.updateLogDisplay();
    }
    
    return this.isActive;
  }
  
  startCapturing() {
    this.interval = setTimeout(this.capture.bind(this), this.captureInterval);
    console.log("AI Player activated");
  }
  
  stopCapturing() {
    if (this.interval) {
      clearTimeout(this.interval);
      this.interval = null;
    }
    console.log("AI Player deactivated");
  }
  
  async capture() {
    if (!this.isActive || this.processingActions) {
      return;
    }
    
    try {
      this.logAction("Capturing game screen for analysis...");
      
      // Get the canvas and convert it to data URL
      const canvas = document.getElementById('canvas');
      const imageDataUrl = canvas.toDataURL('image/png');
      this.uiState.lastScreenshot = imageDataUrl;
      
      // Try to detect game if not already set
      if (!this.currentGameTemplate) {
        const detectedGame = this.detectGame();
        if (detectedGame) {
          this.setGame(detectedGame);
        }
      }
      
      // Process the screen for object recognition
      this.processScreenForObjects(imageDataUrl);
      
      // Save the current state with enhanced metadata
      this.saveGameState(imageDataUrl);
      
      // Analyze the game state and make decisions
      await this.analyzeAndAct(imageDataUrl);
    } catch (error) {
      this.logAction("Error in AI capture process: " + error.message, "error");
      console.error("Error in AI capture process:", error);
    } finally {
      // Schedule the next capture if still active
      if (this.isActive) {
        this.interval = setTimeout(this.capture.bind(this), this.captureInterval);
      }
      this.updateLogDisplay();
    }
  }
  
  // Process the screen image to detect and recognize objects
  processScreenForObjects(imageDataUrl) {
    // Create a grid representation of the screen
    const grid = this.gridifyScreen(imageDataUrl);
    
    // Update the region exploration map
    this.updateRegionMap(grid);
    
    // Try to recognize objects in the grid
    const detectedObjects = this.recognizeObjects(grid);
    
    // Update the object library with any new objects
    if (detectedObjects.length > 0) {
      this.updateObjectLibrary(detectedObjects);
      
      // Log the detection of new objects
      this.logAction(`Detected ${detectedObjects.length} potential objects on screen`, "info");
    }
  }
  
  // Divide the screen into a grid for object detection
  gridifyScreen(imageDataUrl) {
    // In a real implementation, this would use canvas operations to analyze the image
    // For this simulation, we'll create a virtual grid
    
    const gridSize = this.config.gridSize;
    const grid = {
      cells: [],
      timestamp: Date.now(),
      imageHash: this.generateStateHash(imageDataUrl)
    };
    
    // Create gridSize x gridSize grid
    for (let y = 0; y < gridSize; y++) {
      const row = [];
      for (let x = 0; x < gridSize; x++) {
        row.push({
          x: x,
          y: y, 
          // In a real implementation, this would contain color data for this cell
          colorSignature: `${this.generateCellHash(imageDataUrl, x, y, gridSize)}`,
          isEmpty: Math.random() > 0.7 // Simulate empty detection
        });
      }
      grid.cells.push(row);
    }
    
    return grid;
  }
  
  // Generate a hash for a specific grid cell from the image
  generateCellHash(imageDataUrl, gridX, gridY, gridSize) {
    // In a real implementation, this would extract the cell from the image
    // and calculate a hash based on its pixel values
    
    // For simulation, create a deterministic hash based on input
    const baseHash = this.generateStateHash(imageDataUrl);
    return `${baseHash.substring(0, 4)}-${gridX}-${gridY}`;
  }
  
  // Update the region map with new explorations
  updateRegionMap(grid) {
    // Initialize region map if not existing
    if (!this.uiState.regionMap) {
      this.uiState.regionMap = {
        explored: new Set(),
        interesting: new Set(),
        blocked: new Set()
      };
    }
    
    // For each cell in the grid, mark it as explored
    for (let y = 0; y < grid.cells.length; y++) {
      for (let x = 0; x < grid.cells[y].length; x++) {
        const cell = grid.cells[y][x];
        const cellKey = `${cell.x},${cell.y}`;
        
        // Mark as explored
        this.uiState.regionMap.explored.add(cellKey);
        
        // Check if this cell is interesting (not empty)
        if (!cell.isEmpty) {
          this.uiState.regionMap.interesting.add(cellKey);
        }
      }
    }
    
    // Store this grid in history
    const gridKey = `grid-${grid.timestamp}`;
    this.gameMemory.objectMemory.gridHistory[gridKey] = grid;
    
    // Limit size of grid history
    const gridKeys = Object.keys(this.gameMemory.objectMemory.gridHistory);
    if (gridKeys.length > this.config.maxStates) {
      delete this.gameMemory.objectMemory.gridHistory[gridKeys[0]];
    }
  }
  
  // Recognize potential objects in a grid
  recognizeObjects(grid) {
    const detectedObjects = [];
    
    // Look for interesting patterns in the grid
    for (let y = 0; y < grid.cells.length - 1; y++) {
      for (let x = 0; x < grid.cells[y].length - 1; x++) {
        // Check if this could be an object (2x2 area of non-empty cells)
        if (!grid.cells[y][x].isEmpty && 
            !grid.cells[y][x+1].isEmpty && 
            !grid.cells[y+1][x].isEmpty && 
            !grid.cells[y+1][x+1].isEmpty) {
          
          // This could be an object spanning a 2x2 area
          const objectSignature = this.generateObjectSignature(grid, x, y, 2, 2);
          
          detectedObjects.push({
            x: x,
            y: y, 
            width: 2,
            height: 2,
            signature: objectSignature,
            timestamp: Date.now(),
            // Check if this matches any known object
            matchedObject: this.findMatchingKnownObject(objectSignature)
          });
        }
      }
    }
    
    return detectedObjects;
  }
  
  // Generate a signature for an object based on grid cells
  generateObjectSignature(grid, startX, startY, width, height) {
    let signature = "";
    
    for (let y = startY; y < startY + height && y < grid.cells.length; y++) {
      for (let x = startX; x < startX + width && x < grid.cells[y].length; x++) {
        signature += grid.cells[y][x].colorSignature + ";";
      }
    }
    
    return signature;
  }
  
  // Find if a signature matches any known object
  findMatchingKnownObject(signature) {
    for (const [objectId, object] of Object.entries(this.gameMemory.objectMemory.knownObjects)) {
      if (this.compareObjects(signature, object.signature) > 0.8) {
        return {
          id: objectId,
          name: object.name,
          type: object.type,
          confidence: this.compareObjects(signature, object.signature)
        };
      }
    }
    
    return null;
  }
  
  // Compare two object signatures to determine similarity (0-1)
  compareObjects(signature1, signature2) {
    // In a real implementation, this would do proper image comparison
    // For simulation, we'll use a simple string comparison
    
    if (signature1 === signature2) return 1.0;
    
    // Calculate a similarity score
    const parts1 = signature1.split(';');
    const parts2 = signature2.split(';');
    
    let matchCount = 0;
    const minLength = Math.min(parts1.length, parts2.length);
    
    for (let i = 0; i < minLength; i++) {
      if (parts1[i] === parts2[i]) {
        matchCount++;
      }
    }
    
    return matchCount / minLength;
  }
  
  // Update the object library with newly detected objects
  updateObjectLibrary(detectedObjects) {
    for (const object of detectedObjects) {
      // If this object already has a match, update its last seen time
      if (object.matchedObject) {
        const knownObject = this.gameMemory.objectMemory.knownObjects[object.matchedObject.id];
        if (knownObject) {
          knownObject.lastSeen = Date.now();
          knownObject.seenCount++;
          continue;
        }
      }
      
      // Otherwise, add as a new object
      const objectId = `obj-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      
      this.gameMemory.objectMemory.knownObjects[objectId] = {
        id: objectId,
        name: `Unknown Object ${Object.keys(this.gameMemory.objectMemory.knownObjects).length + 1}`,
        type: "unknown",
        signature: object.signature,
        firstSeen: Date.now(),
        lastSeen: Date.now(),
        position: { x: object.x, y: object.y },
        size: { width: object.width, height: object.height },
        seenCount: 1,
        interactions: []
      };
      
      // Limit object memory size
      if (Object.keys(this.gameMemory.objectMemory.knownObjects).length > this.config.objectMemorySize) {
        // Remove the least recently seen object
        let oldestId = null;
        let oldestTime = Infinity;
        
        for (const [id, obj] of Object.entries(this.gameMemory.objectMemory.knownObjects)) {
          if (obj.lastSeen < oldestTime) {
            oldestTime = obj.lastSeen;
            oldestId = id;
          }
        }
        
        if (oldestId) {
          delete this.gameMemory.objectMemory.knownObjects[oldestId];
        }
      }
    }
  }
  
  saveGameState(imageDataUrl) {
    // Create a rich game state snapshot with metadata
    const state = {
      timestamp: Date.now(),
      image: imageDataUrl,
      metrics: {...this.gameMemory.metrics},
      goals: {
        primary: this.gameMemory.goals.primary,
        activeSecondary: this.gameMemory.goals.secondary.find(g => g.status === 'active'),
        activeTertiary: this.gameMemory.goals.tertiary.find(g => g.status === 'active')
      },
      recentActions: this.gameMemory.actions.history.slice(0, 10),
      locationEstimate: this.gameMemory.currentLocation,
      featureHash: this.generateStateHash(imageDataUrl), // Create a unique signature of the state
      detectedObjects: Object.keys(this.gameMemory.objectMemory.knownObjects).length
    };
    
    // Add state to memory, maintaining max size
    this.gameMemory.states.unshift(state);
    if (this.gameMemory.states.length > this.config.maxStates) {
      this.gameMemory.states = this.gameMemory.states.slice(0, this.config.maxStates);
    }
    
    // Check for stuck state with enhanced detection
    this.detectStuckState();
    
    // Update the world model based on recent observations
    this.updateWorldModel(state);
    
    return state;
  }
  
  // Create a simple hash/signature of the screen to detect similar states
  generateStateHash(imageDataUrl) {
    // In a more advanced implementation, this could use actual image processing
    // For now, we'll just use a simple hash of the data URL
    let hash = 0;
    for (let i = 0; i < 100; i++) {
      const char = imageDataUrl.charCodeAt(Math.floor(imageDataUrl.length / 100 * i));
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return hash.toString(16);
  }
  
  // Enhanced stuck detection 
  detectStuckState() {
    if (this.gameMemory.states.length < 3) return false;
    
    // Check if recent states are visually similar
    const currentStateHash = this.gameMemory.states[0].featureHash;
    let similarStateCount = 0;
    
    // Count similar recent states
    for (let i = 1; i < Math.min(this.gameMemory.states.length, 5); i++) {
      if (this.gameMemory.states[i].featureHash === currentStateHash) {
        similarStateCount++;
      }
    }
    
    // Check if we've performed diverse actions without state change
    const recentActionTypes = new Set();
    this.gameMemory.actions.history.slice(0, 10).forEach(action => {
      if (action.button) {
        recentActionTypes.add(action.button);
      }
    });
    
    // If we have enough similar states and diverse actions, we're stuck
    if (similarStateCount >= this.config.stuckThreshold - 1 && recentActionTypes.size >= 3) {
      this.gameMemory.metrics.stuckCount++;
      
      // Record the stuck state with context
      const stuckContext = {
        timestamp: Date.now(),
        stateHash: currentStateHash,
        recentActions: this.gameMemory.actions.history.slice(0, 10),
        goals: {
          primary: this.gameMemory.goals.primary,
          activeSecondary: this.gameMemory.goals.secondary.find(g => g.status === 'active'),
          activeTertiary: this.gameMemory.goals.tertiary.find(g => g.status === 'active')
        },
        consecutiveSimilarStates: similarStateCount + 1,
        knownObjects: Object.keys(this.gameMemory.objectMemory.knownObjects).length
      };
      
      // Apply adaptive stuck-breaking strategy
      this.applyStuckBreakingStrategy(stuckContext);
      
      this.logAction("Stuck state detected. Applying recovery strategy.", "warning");
      return true;
    }
    
    return false;
  }
  
  // Apply an intelligent strategy to break out of stuck states
  applyStuckBreakingStrategy(stuckContext) {
    // Check if we have successful stuck-breaking actions from the past
    if (this.gameMemory.actions.stuckBreakers.length > 0) {
      // Try a previously successful stuck-breaker that we haven't tried recently
      const candidateActions = this.gameMemory.actions.stuckBreakers.filter(action => {
        return !this.gameMemory.actions.history.slice(0, 5).some(
          recent => recent.button === action.button
        );
      });
      
      if (candidateActions.length > 0) {
        // Queue up the most successful stuck-breaker
        const bestAction = candidateActions[0];
        this.gameMemory.actions.pending.push({
          button: bestAction.button,
          duration: bestAction.duration || 500,
          delay: 0,
          reason: "stuck_recovery",
          confidence: 0.9
        });
        return;
      }
    }
    
    // If no known stuck-breakers, dramatically increase exploration
    this.config.explorationRate = Math.min(0.9, this.config.explorationRate * 2);
    
    // Queue some exploratory actions
    // 1. Try a long press in a different direction
    const directions = ["UP", "RIGHT", "DOWN", "LEFT"];
    const recentDirections = new Set(
      this.gameMemory.actions.history
        .slice(0, 5)
        .filter(a => directions.includes(a.button))
        .map(a => a.button)
    );
    
    const unusedDirections = directions.filter(dir => !recentDirections.has(dir));
    
    if (unusedDirections.length > 0) {
      // Try a direction we haven't tried recently
      this.gameMemory.actions.pending.push({
        button: unusedDirections[0],
        duration: 1000, // Long press
        delay: 0,
        reason: "exploration",
        confidence: 0.7
      });
      
      // Follow it with an A press
      this.gameMemory.actions.pending.push({
        button: "A",
        duration: 100,
        delay: 100,
        reason: "exploration",
        confidence: 0.6
      });
    } else {
      // If we've tried all directions, do a complex sequence
      this.gameMemory.actions.pending.push(
        { button: "START", duration: 100, delay: 0, reason: "stuck_recovery", confidence: 0.5 },
        { button: "A", duration: 100, delay: 300, reason: "stuck_recovery", confidence: 0.5 },
        { button: "B", duration: 100, delay: 300, reason: "stuck_recovery", confidence: 0.5 }
      );
    }
    
    // Also adjust goals if we're stuck for too long
    if (stuckContext.consecutiveSimilarStates > this.config.stuckThreshold * 2) {
      this.adjustGoalsForStuckState();
    }
  }
  
  // Adjust goals when stuck for an extended period
  adjustGoalsForStuckState() {
    // Check if we have a tertiary goal that might be causing the stuck state
    const activeTertiary = this.gameMemory.goals.tertiary.find(g => g.status === 'active');
    
    if (activeTertiary) {
      // Mark this goal as failed
      activeTertiary.status = "failed";
      activeTertiary.failReason = "Got stuck while attempting";
      
      this.gameMemory.goals.failed.push(activeTertiary);
      
      // Remove from tertiary goals
      this.gameMemory.goals.tertiary = this.gameMemory.goals.tertiary.filter(
        g => g.id !== activeTertiary.id
      );
      
      // Add a new exploration goal
      this.gameMemory.goals.tertiary.push({
        type: "explore_alternate",
        description: "Find an alternate path after getting stuck",
        createdAt: Date.now(),
        status: "active",
        progress: 0
      });
      
      this.logAction("Changed tertiary goal due to stuck state", "info");
    }
    
    // If we've been stuck too many times on the same secondary goal, 
    // consider changing it as well
    const activeSecondary = this.gameMemory.goals.secondary.find(g => g.status === 'active');
    if (activeSecondary && this.gameMemory.metrics.stuckCount > 5) {
      // Only change secondary goal in extreme cases
      if (this.gameMemory.metrics.stuckCount > 10) {
        activeSecondary.status = "blocked";
        this.gameMemory.goals.failed.push({
          ...activeSecondary,
          failReason: "Excessive stuck states while attempting"
        });
        
        // Try to activate the next secondary goal
        this.updateTertiaryGoals();
        
        this.logAction("Changed secondary goal due to excessive stuck states", "warning");
      }
    }
  }
  
  // Update our understanding of the game world based on observations
  updateWorldModel(state) {
    // Extract location information if possible
    if (this.gameMemory.currentLocation) {
      // If we have a current location, check if we've moved
      const previousState = this.gameMemory.states[1];
      if (previousState && previousState.featureHash !== state.featureHash) {
        // State changed, we may have moved or triggered something
        
        // Record the connection between locations
        if (!this.gameMemory.worldModel.connections[previousState.locationEstimate]) {
          this.gameMemory.worldModel.connections[previousState.locationEstimate] = {};
        }
        
        // Find what action caused the transition
        const transitionAction = this.gameMemory.actions.history[0]; // Most recent action
        if (transitionAction && transitionAction.button) {
          // Record that this action led from previous location to current
          this.gameMemory.worldModel.connections[previousState.locationEstimate][state.locationEstimate] = {
            action: transitionAction.button,
            count: 1,
            success: true
          };
        }
      }
    }
    
    // Update exploration metric based on unique states seen
    const uniqueStates = new Set(this.gameMemory.states.map(s => s.featureHash)).size;
    this.gameMemory.metrics.exploration = Math.min(100, uniqueStates);
  }
  
  // Enhanced pattern detection with sequence learning
  detectPatterns() {
    // We need enough actions to find meaningful patterns
    if (this.gameMemory.actions.history.length < this.config.patternLength * 2) return;
    
    // Look at recent actions
    const recentActions = this.gameMemory.actions.history.slice(0, 30);
    
    // Find sequences of different lengths
    for (let seqLength = 3; seqLength <= this.config.patternLength; seqLength++) {
      const sequences = {};
      
      // Scan for repeating sequences
      for (let i = 0; i <= recentActions.length - seqLength; i++) {
        // Create a signature for this sequence
        const seq = recentActions.slice(i, i + seqLength)
          .filter(a => a.button) // Only include button actions
          .map(a => a.button).join(',');
        
        if (seq.length > 0) {
          sequences[seq] = (sequences[seq] || 0) + 1;
          
          // If we find a repeated pattern
          if (sequences[seq] >= 3) {
            const pattern = {
              sequence: seq.split(','),
              count: sequences[seq],
              lastDetected: Date.now()
            };
            
            // Determine if this pattern is associated with progress or being stuck
            const isStuckPattern = this.gameMemory.metrics.stuckCount > 
              this.gameMemory.actions.history.length / 100;
            
            if (isStuckPattern) {
              // This pattern may be contributing to being stuck
              this.gameMemory.patterns.avoidance[seq] = pattern;
              this.logAction("Detected potentially harmful pattern: " + seq, "warning");
            } else {
              // This might be a useful pattern
              this.gameMemory.patterns.detected[seq] = pattern;
              
              // If we've made progress with this pattern, reinforce it
              if (this.hasRecentlyMadeProgress()) {
                this.gameMemory.patterns.reinforcement[seq] = pattern;
                this.logAction("Reinforcing successful pattern: " + seq, "info");
              }
            }
          }
        }
      }
    }
  }
  
  hasRecentlyMadeProgress() {
    // Check if we've made progress recently (last 30 seconds)
    return Date.now() - this.gameMemory.metrics.lastProgressTime < 30000;
  }
  
  // Planning system
  createPlan() {
    // If we have no primary goal, create one
    if (!this.gameMemory.goals.primary) {
      this.gameMemory.goals.primary = {
        type: "exploration",
        description: "Explore the game world and identify objectives",
        createdAt: Date.now(),
        status: "active"
      };
    }
    
    // Based on the goals, create a plan of action
    const plan = {
      goals: {
        primary: this.gameMemory.goals.primary,
        secondary: this.gameMemory.goals.secondary.find(g => g.status === 'active'),
        tertiary: this.gameMemory.goals.tertiary.find(g => g.status === 'active')
      },
      steps: [],
      createdAt: Date.now(),
      estimatedSteps: 5,
      confidence: 0.7
    };
    
    // If we're stuck, prioritize unsticking
    if (this.gameMemory.metrics.stuckCount > 0 && 
        Date.now() - this.gameMemory.metrics.lastProgressTime > 20000) {
      plan.steps.push({
        type: "unstick",
        description: "Try to break out of stuck state",
        actions: this.generateUnstickActions()
      });
    }
    
    // Add steps based on active tertiary goal
    const activeTertiary = this.gameMemory.goals.tertiary.find(g => g.status === 'active');
    
    if (activeTertiary) {
      switch (activeTertiary.type) {
        case "move_down":
          plan.steps.push({
            type: "navigate",
            description: "Move downward",
            actions: this.generateDirectionalActions("DOWN")
          });
          break;
          
        case "move_up":
          plan.steps.push({
            type: "navigate",
            description: "Move upward",
            actions: this.generateDirectionalActions("UP")
          });
          break;
          
        case "interact":
          plan.steps.push({
            type: "interact",
            description: `Interact with nearby objects`,
            actions: this.generateInteractionActions()
          });
          break;
          
        case "explore":
        case "explore_alternate":
          plan.steps.push({
            type: "explore",
            description: "Navigate and observe",
            actions: this.generateExplorationActions()
          });
          break;
          
        default:
          // Default to exploration
          plan.steps.push({
            type: "explore",
            description: "Explore current area",
            actions: this.generateExplorationActions()
          });
      }
    } else {
      // No active tertiary goal, default to exploration
      plan.steps.push({
        type: "explore",
        description: "Explore current area to find next objective",
        actions: this.generateExplorationActions()
      });
    }
    
    return plan;
  }
  
  generateDirectionalActions(direction) {
    // Generate a sequence of actions moving in the specified direction
    const actions = [];
    
    // Add main directional press
    actions.push({
      button: direction,
      duration: 500,
      delay: 0,
      reason: "navigation"
    });
    
    // Add potential interaction at destination
    if (Math.random() > 0.5) {
      actions.push({
        button: "A",
        duration: 100,
        delay: 600,
        reason: "interaction"
      });
    }
    
    return actions;
  }
  
  generateExplorationActions() {
    // Generate actions that encourage exploration
    const actions = [];
    
    // Choose a direction we haven't tried recently
    const directions = ["UP", "RIGHT", "DOWN", "LEFT"];
    const recentDirections = new Set(
      this.gameMemory.actions.history
        .slice(0, 5)
        .filter(a => directions.includes(a.button))
        .map(a => a.button)
    );
    
    // Prefer directions we haven't tried
    const candidateDirections = directions.filter(d => !recentDirections.has(d));
    const direction = candidateDirections.length > 0 ? 
      candidateDirections[Math.floor(Math.random() * candidateDirections.length)] : 
      directions[Math.floor(Math.random() * directions.length)];
    
    // Add direction press
    actions.push({
      button: direction,
      duration: 500,
      delay: 0,
      reason: "exploration"
    });
    
    // Add interaction button press
    if (Math.random() > 0.5) {
      actions.push({
        button: "A",
        duration: 100,
        delay: 600,
        reason: "exploration"
      });
    }
    
    return actions;
  }
  
  generateUnstickActions() {
    // Actions specifically designed to break out of stuck states
    const actions = [];
    
    // Try pressing START to access menu or pause, then B to cancel
    actions.push(
      { button: "START", duration: 100, delay: 0, reason: "unstick" },
      { button: "B", duration: 100, delay: 300, reason: "unstick" }
    );
    
    // Try a sequence of different directions
    actions.push(
      { button: "UP", duration: 300, delay: 100, reason: "unstick" },
      { button: "RIGHT", duration: 300, delay: 0, reason: "unstick" },
      { button: "DOWN", duration: 300, delay: 0, reason: "unstick" },
      { button: "LEFT", duration: 300, delay: 0, reason: "unstick" }
    );
    
    // Try combination of A + direction
    actions.push(
      { button: "A", duration: 100, delay: 100, reason: "unstick" },
      { button: "RIGHT", duration: 300, delay: 0, reason: "unstick" }
    );
    
    return actions;
  }
  
  generateInteractionActions() {
    // Actions to interact with nearby objects
    const actions = [];
    
    // First look at known objects that might be nearby
    const recentObjects = Object.values(this.gameMemory.objectMemory.knownObjects)
      .filter(obj => Date.now() - obj.lastSeen < 10000)
      .sort((a, b) => b.lastSeen - a.lastSeen);
    
    if (recentObjects.length > 0) {
      // We have recently seen objects to interact with
      const obj = recentObjects[0];
      
      // Try to face and interact with the object
      // Determine direction based on object position
      let direction = "DOWN"; // Default
      
      // In a real implementation, we would calculate this based on object position
      // relative to player position in the grid
      
      actions.push(
        { button: direction, duration: 100, delay: 0, reason: "position_for_interaction" },
        { button: "A", duration: 100, delay: 200, reason: "interact_with_object" }
      );
      
      // Record this interaction with the object
      obj.interactions.push({
        timestamp: Date.now(),
        action: "A",
        result: "unknown" // Will be updated after we see if state changes
      });
    } else {
      // No specific objects, try generic interaction
      actions.push(
        { button: "A", duration: 100, delay: 0, reason: "interaction" },
        { button: "B", duration: 100, delay: 300, reason: "interaction" }
      );
    }
    
    return actions;
  }
  
  executePlan(plan) {
    // Queue up all actions from the plan
    plan.steps.forEach(step => {
      step.actions.forEach(action => {
        this.gameMemory.actions.pending.push(action);
      });
    });
    
    // Record the plan execution
    if (this.gameMemory.goals.primary) {
      this.gameMemory.goals.primary.lastPlan = {
        executedAt: Date.now(),
        plan: plan
      };
    }
    
    return true;
  }
  
  evaluatePlan(plan, outcomes) {
    // Evaluate how well the plan worked
    let success = false;
    
    // Check if state changed
    if (this.gameMemory.states.length >= 2) {
      const beforeState = this.gameMemory.states[1].featureHash;
      const afterState = this.gameMemory.states[0].featureHash;
      success = beforeState !== afterState;
    }
    
    // Update the active goals based on success
    if (success) {
      // Mark time of progress
      this.gameMemory.metrics.lastProgressTime = Date.now();
      
      // Update primary goal progress
      if (this.gameMemory.goals.primary) {
        this.gameMemory.goals.primary.progress = 
          (this.gameMemory.goals.primary.progress || 0) + 1;
      }
      
      // Update active tertiary goal
      const activeTertiary = this.gameMemory.goals.tertiary.find(g => g.status === 'active');
      if (activeTertiary) {
        activeTertiary.progress = (activeTertiary.progress || 0) + 1;
        
        // Check if tertiary goal is complete
        if (activeTertiary.progress >= 3) {
          activeTertiary.status = "completed";
          this.gameMemory.goals.completed.push(activeTertiary);
          
          // Remove from tertiary goals
          this.gameMemory.goals.tertiary = this.gameMemory.goals.tertiary.filter(
            g => g.id !== activeTertiary.id
          );
          
          // Check if this completes a secondary goal
          if (activeTertiary.parentGoal) {
            const parentGoal = this.gameMemory.goals.secondary.find(
              g => g.type === activeTertiary.parentGoal && g.status === 'active'
            );
            
            if (parentGoal) {
              parentGoal.progress = (parentGoal.progress || 0) + 1;
              
              // Check if secondary goal is complete
              if (parentGoal.progress >= 2) {
                parentGoal.status = "completed";
                this.gameMemory.goals.completed.push(parentGoal);
                
                // Update tertiary goals to reflect new active secondary goal
                this.updateTertiaryGoals();
              }
            }
          }
          
          // Create new tertiary goals if needed
          this.updateTertiaryGoals();
        }
      }
    }
    
    return success;
  }
  
  adjustPlan(plan, success) {
    // Adjust exploration rate based on success
    if (this.config.adaptiveExploration) {
      if (success) {
        // If successful, reduce exploration (focus on what works)
        this.config.explorationRate *= this.config.explorationDecay;
      } else {
        // If unsuccessful, increase exploration
        this.config.explorationRate = Math.min(0.9, this.config.explorationRate * 1.5);
      }
    }
    
    return true;
  }
  
  async analyzeAndAct(imageDataUrl) {
    this.processingActions = true;
    this.logAction("Analyzing game state with enhanced cognitive model...");
    this.updateLogDisplay();
    
    try {
      // Detect patterns in previous actions
      this.detectPatterns();
      
      // Prepare context with enhanced game history and cognitive model
      const historyContext = this.prepareHistoryContext();
      
      // Use the LLM to analyze the current state
      const completion = await websim.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You are an advanced AI that plays GameBoy games strategically. You have a cognitive architecture that helps you understand and master games.
            
Your task is to play the game based on the following instructions: ${this.instructions}

${historyContext}

${this.currentGameTemplate ? 'Using the game template provided for guidance.' : ''}

First, analyze the screenshot and describe what you see in the game.
Then use your cognitive architecture to make decisions:
1. Update your mental model of the game world
2. Set or refine goals based on what you observe
3. Create a plan to achieve those goals
4. Generate actions to execute the plan

Respond with a JSON object that contains:
1. A "thoughts" field with your analysis of the current game state
2. A "modelUpdates" field describing what you've learned about the game world
3. A "goals" field outlining your current objectives
4. A "strategy" field explaining your approach
5. An "actions" array of precise actions to take

Each action should include: 
- button: The button to press (A, B, UP, DOWN, LEFT, RIGHT, START, SELECT)
- duration: How long to hold it in milliseconds
- delay: How long to wait before this action in milliseconds`,
          },
          ...this.conversationHistory,
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Here is the current state of the game. Use your cognitive architecture to make strategic decisions.",
              },
              {
                type: "image_url",
                image_url: { url: imageDataUrl },
              }
            ],
          },
        ],
        json: true
      });
      
      // Process the AI's response
      try {
        const response = JSON.parse(completion.content);
        
        // Save the thought process with enhanced cognitive details
        if (response.thoughts) {
          this.uiState.currentAnalysis = response.thoughts;
          this.uiState.thoughtLog.unshift({
            timestamp: new Date().toISOString(),
            thoughts: response.thoughts
          });
          
          // Trim thought log if too long
          if (this.uiState.thoughtLog.length > this.config.maxLogEntries) {
            this.uiState.thoughtLog = this.uiState.thoughtLog.slice(0, this.config.maxLogEntries);
          }
          
          this.logAction("AI Analysis: " + (typeof response.thoughts === 'string' ? 
            response.thoughts.substring(0, 100) + "..." : 
            "Complex analysis completed"));
        }
        
        // Update mental model with AI insights
        if (response.modelUpdates) {
          if (typeof response.modelUpdates === 'object') {
            this.logAction("Updating world model with structured data");
            // Merge the model updates with our world model
            Object.assign(this.gameMemory.worldModel, response.modelUpdates);
          } else if (typeof response.modelUpdates === 'string') {
            this.logAction("Updating world model: " + response.modelUpdates.substring(0, 100) + "...");
          } else {
            this.logAction("Received model updates in unexpected format");
          }
        }
        
        // Update goals based on AI recommendations
        if (response.goals) {
          if (typeof response.goals === 'string') {
            this.logAction("Setting goals: " + response.goals);
          } else if (typeof response.goals === 'object') {
            this.logAction("Setting structured goals");
            
            // Update the primary goal if provided
            if (response.goals.primary) {
              this.gameMemory.goals.primary = response.goals.primary;
            }
            
            // Update secondary goals if provided
            if (response.goals.secondary) {
              // If it's an array, replace all secondary goals
              if (Array.isArray(response.goals.secondary)) {
                this.gameMemory.goals.secondary = response.goals.secondary;
              } else {
                // Otherwise just update the active one
                const activeIndex = this.gameMemory.goals.secondary.findIndex(g => g.status === 'active');
                if (activeIndex >= 0) {
                  this.gameMemory.goals.secondary[activeIndex] = {
                    ...this.gameMemory.goals.secondary[activeIndex],
                    ...response.goals.secondary
                  };
                } else {
                  // No active secondary goal, add this as a new one
                  this.gameMemory.goals.secondary.push({
                    ...response.goals.secondary,
                    status: 'active'
                  });
                }
              }
            }
            
            // Update tertiary goals if provided
            if (response.goals.tertiary) {
              if (Array.isArray(response.goals.tertiary)) {
                this.gameMemory.goals.tertiary = response.goals.tertiary;
              } else {
                const activeIndex = this.gameMemory.goals.tertiary.findIndex(g => g.status === 'active');
                if (activeIndex >= 0) {
                  this.gameMemory.goals.tertiary[activeIndex] = {
                    ...this.gameMemory.goals.tertiary[activeIndex],
                    ...response.goals.tertiary
                  };
                } else {
                  this.gameMemory.goals.tertiary.push({
                    ...response.goals.tertiary,
                    status: 'active'
                  });
                }
              }
            }
          }
        }
        
        // Save the strategy for future reference
        if (response.strategy) {
          if (typeof response.strategy === 'string') {
            this.logAction("Strategy: " + response.strategy.substring(0, 100) + "...");
          }
        }
        
        // Save this exchange to the conversation history
        this.conversationHistory.push({
          role: "user",
          content: "Here is the current state of the game. What should I do next?",
        });
        
        this.conversationHistory.push({
          role: "assistant",
          content: completion.content,
        });
        
        // Limit conversation history to prevent token overuse
        if (this.conversationHistory.length > this.config.maxConversationHistory) {
          this.conversationHistory = this.conversationHistory.slice(-this.config.maxConversationHistory);
        }
        
        // Process the actions with the enhanced action system
        if (response.actions && response.actions.length > 0) {
          this.logAction(`Planning to execute ${response.actions.length} strategic actions`);
          
          // Add contextual metadata to actions
          const enhancedActions = response.actions.map(action => ({
            ...action,
            source: "ai_planning",
            confidence: 0.8,
            timestamp: Date.now()
          }));
          
          // Execute the actions
          await this.processActions(enhancedActions);
          
          // Record a summary in our metrics
          this.gameMemory.metrics.actionCount = 
            (this.gameMemory.metrics.actionCount || 0) + response.actions.length;
          
          // After executing actions, check for patterns
          this.detectPatterns();
        } else {
          this.logAction("No actions to take at this time - analyzing game state");
        }
      } catch (e) {
        this.logAction("Error processing AI response: " + e.message, "error");
        console.error("Error processing AI response:", e);
        console.log("Raw response:", completion.content);
        
        // Fall back to a basic exploration strategy
        const fallbackActions = this.generateExplorationActions();
        await this.processActions(fallbackActions);
      }
    } catch (error) {
      this.logAction("Error in analysis phase: " + error.message, "error");
      console.error("Error calling LLM:", error);
      
      // Still try to execute a basic strategy
      const emergencyActions = this.generateUnstickActions();
      await this.processActions(emergencyActions);
    } finally {
      this.processingActions = false;
      this.updateLogDisplay();
    }
  }
  
  prepareHistoryContext() {
    // Create a comprehensive context with the cognitive architecture state
    let context = `## Game Knowledge\n`;
    
    // Add current game type if detected
    if (this.currentGameTemplate) {
      context += `### Detected Game: ${Object.keys(this.gameTemplates).find(key => 
        this.gameTemplates[key] === this.currentGameTemplate) || "Unknown"}\n`;
    }
    
    // Add current goals hierarchy
    context += `### Goal Hierarchy:\n`;
    
    // Primary goal
    if (this.gameMemory.goals.primary) {
      context += `- Primary Goal (${this.gameMemory.goals.primary.progress || 0}% complete): ${this.gameMemory.goals.primary.description || this.gameMemory.goals.primary.type}\n`;
    } else {
      context += `- No primary goal set yet\n`;
    }
    
    // Secondary goals
    context += `- Secondary Goals:\n`;
    const activeSecondary = this.gameMemory.goals.secondary.find(g => g.status === 'active');
    if (activeSecondary) {
      context += `  - ACTIVE (${activeSecondary.progress || 0}% complete): ${activeSecondary.description || activeSecondary.type}\n`;
    }
    
    const pendingSecondary = this.gameMemory.goals.secondary.filter(g => g.status === 'pending');
    if (pendingSecondary.length > 0) {
      pendingSecondary.slice(0, 3).forEach(goal => {
        context += `  - PENDING: ${goal.description || goal.type}\n`;
      });
    }
    
    // Tertiary goals
    context += `- Tertiary Goals (immediate tasks):\n`;
    const activeTertiary = this.gameMemory.goals.tertiary.find(g => g.status === 'active');
    if (activeTertiary) {
      context += `  - ACTIVE (${activeTertiary.progress || 0}% complete): ${activeTertiary.description || activeTertiary.type}\n`;
    } else {
      context += `  - No active tertiary goal\n`;
    }
    
    // Add completed goals
    if (this.gameMemory.goals.completed.length > 0) {
      context += `\n### Recently Completed Goals:\n`;
      this.gameMemory.goals.completed.slice(0, 3).forEach(goal => {
        context += `- ${goal.description || goal.type}\n`;
      });
    }
    
    // Add detected objects information
    context += `\n### Object Recognition:\n`;
    context += `- Detected ${Object.keys(this.gameMemory.objectMemory.knownObjects).length} distinct objects in the game\n`;
    
    // List a few recently seen objects
    const recentObjects = Object.values(this.gameMemory.objectMemory.knownObjects)
      .sort((a, b) => b.lastSeen - a.lastSeen)
      .slice(0, 3);
    
    if (recentObjects.length > 0) {
      context += `- Recently seen objects:\n`;
      recentObjects.forEach(obj => {
        context += `  - ${obj.name} (seen ${obj.seenCount} times)\n`;
      });
    }
    
    // Add exploration status
    context += `\n### Exploration Status:\n`;
    context += `- Explored approximately ${this.gameMemory.metrics.exploration}% of the game\n`;
    context += `- Discovered ${Object.keys(this.gameMemory.worldModel.knownLocations).length} distinct locations\n`;
    
    // Add metrics
    context += `\n### Performance Metrics:\n`;
    context += `- Total actions: ${this.gameMemory.metrics.actionCount || 0}\n`;
    context += `- Stuck count: ${this.gameMemory.metrics.stuckCount || 0}\n`;
    context += `- Time since last progress: ${Math.floor((Date.now() - this.gameMemory.metrics.lastProgressTime) / 1000)} seconds\n`;
    
    // Add detected patterns
    if (Object.keys(this.gameMemory.patterns.detected).length > 0) {
      context += `\n### Detected Patterns:\n`;
      Object.entries(this.gameMemory.patterns.detected)
        .slice(0, 3)
        .forEach(([pattern, data]) => {
          context += `- Pattern [${pattern}] observed ${data.count} times\n`;
        });
    }
    
    // Add successful strategies
    if (Object.keys(this.gameMemory.patterns.reinforcement).length > 0) {
      context += `\n### Successful Strategies:\n`;
      Object.entries(this.gameMemory.patterns.reinforcement)
        .slice(0, 3)
        .forEach(([pattern, data]) => {
          context += `- Strategy [${pattern}] has been effective\n`;
        });
    }
    
    // Add warning if stuck
    if (this.gameMemory.metrics.stuckCount > 2) {
      context += `\n### Warning: Repeated stuck states detected. Consider these strategies:\n`;
      context += `- Try a completely different approach\n`;
      context += `- Look for interactive elements you haven't engaged with\n`;
      context += `- Consider whether you need to solve a puzzle or find an item\n`;
    }
    
    // Recent actions history
    if (this.gameMemory.actions.history.length > 0) {
      context += `\n### Recent Actions:\n`;
      const recentActions = this.gameMemory.actions.history.slice(0, 8);
      recentActions.forEach(action => {
        if (action.button) {
          context += `- Pressed ${action.button} for ${action.duration || 100}ms\n`;
        }
      });
    }
    
    // Add game template guidance if available
    if (this.currentGameTemplate) {
      context += `\n### Game-Specific Guidance:\n`;
      
      // Add information from the template in a way that's useful to the AI
      if (this.currentGameTemplate.start_location) {
        context += `- Start location: ${this.currentGameTemplate.start_location.description || "Unknown"}\n`;
      }
      
      // Extract key progression information
      const nextGoals = [];
      
      // For Pokemon specifically
      if (this.currentGameTemplate.navigate_to_stairs) {
        nextGoals.push("Navigate to stairs: " + this.currentGameTemplate.navigate_to_stairs.movement_instruction);
      }
      
      if (this.currentGameTemplate.first_floor?.navigate_to_exit) {
        nextGoals.push(this.currentGameTemplate.first_floor.navigate_to_exit.movement_instruction);
      }
      
      if (this.currentGameTemplate.pallet_town_outdoors) {
        nextGoals.push(this.currentGameTemplate.pallet_town_outdoors.movement_instruction);
      }
      
      if (nextGoals.length > 0) {
        context += `- Progression steps:\n`;
        nextGoals.forEach(goal => {
          context += `  - ${goal}\n`;
        });
      }
      
      // Add warnings about important triggers
      if (this.currentGameTemplate.pallet_town_outdoors?.grass_warning) {
        context += `- Warning: ${this.currentGameTemplate.pallet_town_outdoors.grass_warning}\n`;
      }
    }
    
    return context;
  }
  
  async processActions(actions) {
    if (!actions || !actions.length) {
      console.log("No actions to process");
      return;
    }
    
    console.log("Processing strategic actions:", actions);
    
    for (const action of actions) {
      // Add to game memory with enhanced metadata
      const actionWithMeta = {
        ...action,
        timestamp: Date.now(),
        stateBeforeHash: this.gameMemory.states[0]?.featureHash,
        goalContext: {
          primary: this.gameMemory.goals.primary?.type,
          secondary: this.gameMemory.goals.secondary.find(g => g.status === 'active')?.type,
          tertiary: this.gameMemory.goals.tertiary.find(g => g.status === 'active')?.type
        }
      };
      
      this.gameMemory.actions.history.unshift(actionWithMeta);
      if (this.gameMemory.actions.history.length > this.config.maxActions) {
        this.gameMemory.actions.history = this.gameMemory.actions.history.slice(0, this.config.maxActions);
      }
      
      // Log the action with context
      this.logAction(`Executing: ${action.button} (duration: ${action.duration || 100}ms, delay: ${action.delay || 0}ms, reason: ${action.reason || 'planning'})`);
      this.updateLogDisplay();
      
      // Wait for any delay
      if (action.delay && action.delay > 0) {
        await new Promise(resolve => setTimeout(resolve, action.delay));
      }
      
      // Press the button
      this.pressButton(action.button, true);
      
      // Add to UI action history
      this.uiState.actionHistory.unshift({
        timestamp: new Date().toISOString(),
        button: action.button,
        duration: action.duration || 100,
        delay: action.delay || 0,
        reason: action.reason || 'execute'
      });
      
      // Trim action history if too long
      if (this.uiState.actionHistory.length > this.config.maxLogEntries * 3) {
        this.uiState.actionHistory = this.uiState.actionHistory.slice(0, this.config.maxLogEntries * 3);
      }
      
      // Hold for duration
      if (action.duration && action.duration > 0) {
        await new Promise(resolve => setTimeout(resolve, action.duration));
      } else {
        // Default press duration
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      // Release the button
      this.pressButton(action.button, false);
      
      // For longer button sequences, add a small pause between actions
      if (actions.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }
    
    // After completing actions, check if they resolved a stuck state
    if (this.gameMemory.metrics.stuckCount > 0) {
      // Capture a new screenshot to see if state changed
      const canvas = document.getElementById('canvas');
      const newImageDataUrl = canvas.toDataURL('image/png');
      const newStateHash = this.generateStateHash(newImageDataUrl);
      
      // If the state changed after our actions
      if (newStateHash !== this.gameMemory.states[0].featureHash) {
        // Record which actions helped break the stuck state
        actions.forEach(action => {
          this.gameMemory.actions.stuckBreakers.push({
            button: action.button,
            duration: action.duration,
            successCount: 1,
            lastSuccess: Date.now()
          });
        });
        
        // Update metrics
        this.gameMemory.metrics.lastProgressTime = Date.now();
        this.logAction("Successfully broke out of stuck state!", "success");
      }
    }
  }
  
  pressButton(button, isPressed) {
    // This function will trigger the input via the existing input system
    if (isPressed) {
      this.gameboy.input.pressKey(button);
    } else {
      this.gameboy.input.releaseKey(button);
    }
    
    console.log(`Button ${button} ${isPressed ? 'pressed' : 'released'}`);
  }
  
  setInstructions(instructions) {
    this.instructions = instructions;
    // Reset conversation history when instructions change
    this.conversationHistory = [];
    this.logAction("AI instructions updated: " + instructions);
    this.updateLogDisplay();
    console.log("AI instructions updated:", instructions);
  }
  
  logAction(message, type = "info") {
    const logEntry = {
      timestamp: new Date().toISOString(),
      message: message,
      type: type
    };
    
    this.uiState.actionHistory.unshift(logEntry);
    this.uiState.statusMessages.unshift(logEntry);
    
    // Trim logs if they get too large
    if (this.uiState.actionHistory.length > this.config.maxLogEntries * 3) {
      this.uiState.actionHistory = this.uiState.actionHistory.slice(0, this.config.maxLogEntries * 3);
    }
    
    if (this.uiState.statusMessages.length > this.config.maxLogEntries * 2) {
      this.uiState.statusMessages = this.uiState.statusMessages.slice(0, this.config.maxLogEntries * 2);
    }
    
    console.log(`[AI Player] ${message}`);
  }
  
  updateLogDisplay() {
    const logContainer = document.getElementById('ai-log-container');
    if (!logContainer) return;
    
    let logHTML = '<div class="ai-log-content">';
    
    // Add current analysis
    if (this.uiState.currentAnalysis) {
      logHTML += `<div class="ai-analysis">
        <h4>Current Analysis:</h4>
        <p>${this.uiState.currentAnalysis}</p>
      </div>`;
    }
    
    // Add current goals section with hierarchy
    logHTML += `<div class="ai-goals">
      <h4>Goal Hierarchy:</h4>`;
    
    // Primary goal
    if (this.gameMemory.goals.primary) {
      logHTML += `<p><strong>Primary Goal:</strong> ${this.gameMemory.goals.primary.description || this.gameMemory.goals.primary.type} (${this.gameMemory.goals.primary.progress || 0}%)</p>`;
    }
    
    // Secondary goals
    const activeSecondary = this.gameMemory.goals.secondary.find(g => g.status === 'active');
    if (activeSecondary) {
      logHTML += `<p><strong>Active Secondary:</strong> ${activeSecondary.description || activeSecondary.type} (${activeSecondary.progress || 0}%)</p>`;
    }
    
    // Tertiary goals
    const activeTertiary = this.gameMemory.goals.tertiary.find(g => g.status === 'active');
    if (activeTertiary) {
      logHTML += `<p><strong>Current Task:</strong> ${activeTertiary.description || activeTertiary.type} (${activeTertiary.progress || 0}%)</p>`;
    }
    
    logHTML += `</div>`;
    
    // Add object recognition section
    const objectCount = Object.keys(this.gameMemory.objectMemory.knownObjects).length;
    if (objectCount > 0) {
      logHTML += `<div class="ai-objects">
        <h4>Object Recognition:</h4>
        <p>Identified ${objectCount} distinct objects in the game world</p>`;
      
      // Show most recently seen objects
      const recentObjects = Object.values(this.gameMemory.objectMemory.knownObjects)
        .sort((a, b) => b.lastSeen - a.lastSeen)
        .slice(0, 3);
      
      if (recentObjects.length > 0) {
        logHTML += `<ul>`;
        recentObjects.forEach(obj => {
          const timeAgo = Math.floor((Date.now() - obj.lastSeen) / 1000);
          logHTML += `<li>${obj.name} (seen ${obj.seenCount} times, ${timeAgo}s ago)</li>`;
        });
        logHTML += `</ul>`;
      }
      
      logHTML += `</div>`;
    }
    
    // Add pattern detection section
    if (Object.keys(this.gameMemory.patterns.detected).length > 0) {
      logHTML += `<div class="ai-patterns">
        <h4>Detected Patterns:</h4>
        <ul>`;
      
      // Show detected patterns
      Object.entries(this.gameMemory.patterns.detected)
        .slice(0, 3)
        .forEach(([pattern, data]) => {
          logHTML += `<li>Pattern: ${pattern} (${data.count} times)</li>`;
        });
      
      // Show reinforced patterns
      if (Object.keys(this.gameMemory.patterns.reinforcement).length > 0) {
        Object.entries(this.gameMemory.patterns.reinforcement)
          .slice(0, 2)
          .forEach(([pattern, data]) => {
            logHTML += `<li class="log-success">Effective: ${pattern}</li>`;
          });
      }
      
      // Show patterns to avoid
      if (Object.keys(this.gameMemory.patterns.avoidance).length > 0) {
        Object.entries(this.gameMemory.patterns.avoidance)
          .slice(0, 2)
          .forEach(([pattern, data]) => {
            logHTML += `<li class="log-error">Avoid: ${pattern}</li>`;
          });
      }
      
      logHTML += `</ul>
      </div>`;
    }
    
    // Add metrics section
    logHTML += `<div class="ai-metrics">
      <h4>Performance:</h4>
      <ul>
        <li>Total actions: ${this.gameMemory.metrics.actionCount || 0}</li>
        <li>Stuck count: ${this.gameMemory.metrics.stuckCount || 0}</li>
        <li>Exploration: ${this.gameMemory.metrics.exploration || 0}%</li>
        <li>Time since progress: ${Math.floor((Date.now() - this.gameMemory.metrics.lastProgressTime) / 1000)}s</li>
        <li>Exploration rate: ${(this.config.explorationRate * 100).toFixed(1)}%</li>
      </ul>
    </div>`;
    
    // Add region exploration map visualization if available
    if (this.uiState.regionMap) {
      const exploredCount = this.uiState.regionMap.explored.size;
      const interestingCount = this.uiState.regionMap.interesting.size;
      
      logHTML += `<div class="ai-region-map">
        <h4>Exploration Map:</h4>
        <p>Explored ${exploredCount} grid cells, found ${interestingCount} points of interest</p>
      </div>`;
    }
    
    // Add game template info if available
    if (this.currentGameTemplate) {
      const gameName = Object.keys(this.gameTemplates).find(key => 
        this.gameTemplates[key] === this.currentGameTemplate) || "Unknown";
      
      logHTML += `<div class="ai-game-template">
        <h4>Game Template:</h4>
        <p>Using template for: <strong>${gameName}</strong></p>
      </div>`;
    }
    
    // Add action history
    logHTML += '<div class="ai-history"><h4>Recent Actions:</h4><ul>';
    for (let i = 0; i < Math.min(this.uiState.actionHistory.length, this.config.maxLogEntries); i++) {
      const log = this.uiState.actionHistory[i];
      const time = new Date(log.timestamp).toLocaleTimeString();
      const className = log.type === "error" ? "log-error" : 
                       log.type === "warning" ? "log-warning" : 
                       log.type === "success" ? "log-success" : "log-info";
      
      logHTML += `<li class="${className}"><span class="log-time">[${time}]</span> ${log.message}</li>`;
    }
    logHTML += '</ul></div>';
    
    logHTML += '</div>';
    
    logContainer.innerHTML = logHTML;
  }
}