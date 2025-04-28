class AIPlayer {
  constructor(gameboy, options = {}) {
    this.gameboy = gameboy;
    this.isActive = false;
    this.interval = null;
    this.instructions = options.instructions || "Play the game intelligently.";
    this.captureInterval = options.captureInterval || 7000; // 7 seconds default
    this.conversationHistory = [];
    this.processingActions = false;
    
    // Enhanced memory and history tracking
    this.gameMemory = {
      states: [],           // Stores screenshots with timestamps
      actions: [],          // All actions taken
      patterns: {},         // Detected patterns of behavior
      successStates: [],    // States that led to progress
      failureStates: [],    // States that were problematic
      keyAreas: {},         // Important areas identified in the game
      progressMarkers: []   // Indicators of progress in the game
    };
    
    // Config for history management
    this.maxStates = 10;           // Max number of full state snapshots to keep
    this.maxActions = 100;         // Max number of actions to remember
    this.patternThreshold = 3;     // Min occurrences to recognize a pattern
    this.maxLogEntries = 10;       // UI log display limit
    
    // Action tracking for UI
    this.actionHistory = [];
    this.thoughtLog = [];
    this.currentAnalysis = "";
    this.lastScreenshot = null;
    
    // Performance metrics
    this.metrics = {
      actionCount: 0,
      uniqueActionsCount: 0,
      successRate: 0,
      stuckCount: 0,
      lastProgressTime: Date.now()
    };
  }
  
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
    // Start capturing on a timer
    this.interval = setTimeout(this.capture.bind(this), this.captureInterval);
    console.log("AI Player activated");
  }
  
  stopCapturing() {
    // Stop the capture cycle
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
      this.lastScreenshot = imageDataUrl;
      
      // Save the current state to memory
      this.saveGameState(imageDataUrl);
      
      // Call the LLM with the screenshot, instructions, and history
      await this.callLLM(imageDataUrl);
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
  
  saveGameState(imageDataUrl) {
    const state = {
      timestamp: Date.now(),
      image: imageDataUrl,
      actions: [...this.actionHistory.slice(0, 10)], // Last 10 actions
      metrics: {...this.metrics}
    };
    
    // Add state to memory, maintaining max size
    this.gameMemory.states.unshift(state);
    if (this.gameMemory.states.length > this.maxStates) {
      this.gameMemory.states = this.gameMemory.states.slice(0, this.maxStates);
    }
    
    // Check for stuck state (repeated similar states)
    this.detectStuckState();
  }
  
  detectStuckState() {
    // Simple implementation: check if many actions with no progress
    if (this.gameMemory.states.length >= 3) {
      const timeSinceLastProgress = Date.now() - this.metrics.lastProgressTime;
      if (timeSinceLastProgress > 30000) { // 30 seconds
        this.metrics.stuckCount++;
        this.logAction("Possible stuck state detected. Trying different approach.", "warning");
      }
    }
  }
  
  // Detect repetitive patterns in actions
  detectPatterns() {
    // Count sequences of 2-4 actions that repeat
    const actions = this.gameMemory.actions.slice(0, 30); // Look at last 30 actions
    
    if (actions.length < 6) return; // Need enough actions to find patterns
    
    const sequences = {};
    
    // Check for sequences of different lengths
    for (let seqLength = 2; seqLength <= 4; seqLength++) {
      for (let i = 0; i < actions.length - seqLength; i++) {
        const seq = actions.slice(i, i + seqLength).map(a => a.button).join(',');
        sequences[seq] = (sequences[seq] || 0) + 1;
        
        // If we find a repeated pattern above threshold
        if (sequences[seq] >= this.patternThreshold) {
          this.gameMemory.patterns[seq] = {
            count: sequences[seq],
            actions: actions.slice(i, i + seqLength),
            lastDetected: Date.now()
          };
        }
      }
    }
  }
  
  async callLLM(imageDataUrl) {
    this.processingActions = true;
    this.logAction("Analyzing game state...");
    this.updateLogDisplay();
    
    try {
      // Prepare context with game history
      const historyContext = this.prepareHistoryContext();
      
      const completion = await websim.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You are an AI that plays GameBoy games. You will be given a screenshot of a game and need to respond with what buttons to press.
            
Your task is to play the game based on the following instructions: ${this.instructions}

${historyContext}

First, analyze the screenshot and describe what you see in the game.
Then consider your past actions and their results to make better decisions.
Finally respond with a JSON object that contains:
1. A "thoughts" field with your analysis of the current game state
2. A "reflection" field where you reflect on your past actions and their effectiveness
3. An "actions" array of actions to take

Each action should include: 
- button: The button to press (A, B, UP, DOWN, LEFT, RIGHT, START, SELECT)
- duration: How long to hold it in milliseconds
- delay: How long to wait before this action in milliseconds

Example response:
{
  "thoughts": "I can see the player character on the left side of the screen. There appears to be an enemy approaching from the right. I should jump over it by pressing the A button.",
  "reflection": "Previously I tried moving left which didn't work because there was a wall. My pattern of repeatedly pressing B didn't achieve anything. I should try a different approach.",
  "actions": [
    {"button": "RIGHT", "duration": 500, "delay": 0},
    {"button": "A", "duration": 100, "delay": 600}
  ]
}`,
          },
          ...this.conversationHistory,
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Here is the current state of the game. Using your memory of past actions, what should I do next?",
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
        
        // Save the thought process
        if (response.thoughts) {
          this.currentAnalysis = response.thoughts;
          this.thoughtLog.unshift({
            timestamp: new Date().toISOString(),
            thoughts: response.thoughts
          });
          
          // Trim thought log if too long
          if (this.thoughtLog.length > this.maxLogEntries) {
            this.thoughtLog = this.thoughtLog.slice(0, this.maxLogEntries);
          }
          
          this.logAction("AI Analysis: " + response.thoughts.substring(0, 100) + "...");
        }
        
        // Save reflection if provided
        if (response.reflection) {
          this.logAction("AI Reflection: " + response.reflection.substring(0, 100) + "...");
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
        
        // Limit conversation history to last 4 exchanges
        if (this.conversationHistory.length > 8) {
          this.conversationHistory = this.conversationHistory.slice(-8);
        }
        
        // Process the actions
        if (response.actions && response.actions.length > 0) {
          this.logAction(`Planning to execute ${response.actions.length} actions`);
          await this.processActions(response.actions);
          
          // Update metrics
          this.metrics.actionCount += response.actions.length;
          
          // After executing actions, check for patterns
          this.detectPatterns();
        } else {
          this.logAction("No actions to take at this time");
        }
      } catch (e) {
        this.logAction("Error processing AI response: " + e.message, "error");
        console.error("Error processing AI response:", e);
        console.log("Raw response:", completion.content);
      }
    } catch (error) {
      this.logAction("Error calling LLM: " + error.message, "error");
      console.error("Error calling LLM:", error);
    } finally {
      this.processingActions = false;
      this.updateLogDisplay();
    }
  }
  
  prepareHistoryContext() {
    // Create a summary of past actions and their results
    let context = `## Game History\n`;
    
    // Add info about current metrics
    context += `You've made ${this.metrics.actionCount} actions total.\n`;
    
    // Add info about patterns detected
    if (Object.keys(this.gameMemory.patterns).length > 0) {
      context += `\n### Detected Patterns:\n`;
      for (const [pattern, data] of Object.entries(this.gameMemory.patterns)) {
        context += `- You've repeated the sequence [${pattern}] ${data.count} times\n`;
      }
    }
    
    // Add warning if stuck
    if (this.metrics.stuckCount > 0) {
      context += `\n### Warning: You may be stuck in a loop. Try a completely different approach.\n`;
    }
    
    // Recent actions history
    if (this.actionHistory.length > 0) {
      context += `\n### Recent Actions:\n`;
      const recentActions = this.actionHistory.slice(0, 15);
      recentActions.forEach(action => {
        if (action.button) {
          context += `- Pressed ${action.button} for ${action.duration}ms\n`;
        }
      });
    }
    
    return context;
  }
  
  async processActions(actions) {
    if (!actions || !actions.length) {
      console.log("No actions to process");
      return;
    }
    
    console.log("Processing actions:", actions);
    
    for (const action of actions) {
      // Add to game memory
      this.gameMemory.actions.push(action);
      if (this.gameMemory.actions.length > this.maxActions) {
        this.gameMemory.actions = this.gameMemory.actions.slice(-this.maxActions);
      }
      
      // Log the action
      this.logAction(`Executing: ${action.button} (duration: ${action.duration || 100}ms, delay: ${action.delay || 0}ms)`);
      this.updateLogDisplay();
      
      // Wait for any delay
      if (action.delay && action.delay > 0) {
        await new Promise(resolve => setTimeout(resolve, action.delay));
      }
      
      // Press the button
      this.pressButton(action.button, true);
      
      // Add to action history
      this.actionHistory.unshift({
        timestamp: new Date().toISOString(),
        button: action.button,
        duration: action.duration || 100,
        delay: action.delay || 0
      });
      
      // Trim action history if too long
      if (this.actionHistory.length > this.maxLogEntries * 3) {
        this.actionHistory = this.actionHistory.slice(0, this.maxLogEntries * 3);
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
    
    this.actionHistory.unshift(logEntry);
    
    // Trim log if it gets too large
    if (this.actionHistory.length > this.maxLogEntries * 3) {
      this.actionHistory = this.actionHistory.slice(0, this.maxLogEntries * 3);
    }
    
    console.log(`[AI Player] ${message}`);
  }
  
  updateLogDisplay() {
    const logContainer = document.getElementById('ai-log-container');
    if (!logContainer) return;
    
    let logHTML = '<div class="ai-log-content">';
    
    // Add current analysis
    if (this.currentAnalysis) {
      logHTML += `<div class="ai-analysis">
        <h4>Current Analysis:</h4>
        <p>${this.currentAnalysis}</p>
      </div>`;
    }
    
    // Add pattern detection section
    if (Object.keys(this.gameMemory.patterns).length > 0) {
      logHTML += `<div class="ai-patterns">
        <h4>Detected Patterns:</h4>
        <ul>`;
      
      for (const [pattern, data] of Object.entries(this.gameMemory.patterns)) {
        logHTML += `<li>Repeated sequence: ${pattern} (${data.count} times)</li>`;
      }
      
      logHTML += `</ul>
      </div>`;
    }
    
    // Add metrics section
    logHTML += `<div class="ai-metrics">
      <h4>Performance:</h4>
      <ul>
        <li>Total actions: ${this.metrics.actionCount}</li>
        <li>Stuck count: ${this.metrics.stuckCount}</li>
      </ul>
    </div>`;
    
    // Add action history
    logHTML += '<div class="ai-history"><h4>Recent Actions:</h4><ul>';
    for (let i = 0; i < Math.min(this.actionHistory.length, this.maxLogEntries); i++) {
      const log = this.actionHistory[i];
      const time = new Date(log.timestamp).toLocaleTimeString();
      const className = log.type === "error" ? "log-error" : "log-info";
      
      logHTML += `<li class="${className}"><span class="log-time">[${time}]</span> ${log.message}</li>`;
    }
    logHTML += '</ul></div>';
    
    logHTML += '</div>';
    
    logContainer.innerHTML = logHTML;
  }
}