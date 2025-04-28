class AIPlayer {
  constructor(gameboy, options = {}) {
    this.gameboy = gameboy;
    this.isActive = false;
    this.interval = null;
    this.instructions = options.instructions || "Play the game intelligently.";
    this.captureInterval = options.captureInterval || 7000; // 7 seconds default
    this.conversationHistory = [];
    this.processingActions = false;
    
    // Action tracking
    this.actionHistory = [];
    this.thoughtLog = [];
    this.maxLogEntries = 10; // Maximum number of entries to keep in history
    this.currentAnalysis = "";
    this.lastScreenshot = null;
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
      
      // Call the LLM with the screenshot and instructions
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
  
  async callLLM(imageDataUrl) {
    this.processingActions = true;
    this.logAction("Analyzing game state...");
    this.updateLogDisplay();
    
    try {
      const completion = await websim.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You are an AI that plays Gameboy games. You will be given a screenshot of a game and need to respond with what buttons to press.
            
Your task is to play the game based on the following instructions: ${this.instructions}

First, analyze the screenshot and describe what you see in the game and your reasoning about what to do.
Then respond with a JSON object that contains:
1. A "thoughts" field with your analysis of the current game state
2. An "actions" array of actions to take

Each action should include: 
- button: The button to press (A, B, UP, DOWN, LEFT, RIGHT, START, SELECT)
- duration: How long to hold it in milliseconds
- delay: How long to wait before this action in milliseconds

Example response:
{
  "thoughts": "I can see the player character on the left side of screen. There appears to be an enemy approaching from the right. I should jump over it by pressing the A button.",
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
                text: "Here is the current state of the game. What buttons should I press next?",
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
        
        // Save this exchange to the conversation history
        this.conversationHistory.push({
          role: "user",
          content: "Here is the current state of the game. What buttons should I press next?",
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
  
  async processActions(actions) {
    if (!actions || !actions.length) {
      console.log("No actions to process");
      return;
    }
    
    console.log("Processing actions:", actions);
    
    for (const action of actions) {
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