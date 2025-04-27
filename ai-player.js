class AIPlayer {
  constructor(gameboy, options = {}) {
    this.gameboy = gameboy;
    this.isActive = false;
    this.interval = null;
    this.instructions = options.instructions || "Play the game intelligently.";
    this.captureInterval = options.captureInterval || 7000; // 7 seconds default
    this.conversationHistory = [];
    this.processingActions = false;
  }
  
  toggle(enable) {
    if (enable === undefined) {
      enable = !this.isActive;
    }
    
    if (enable && !this.isActive) {
      this.isActive = true;
      this.startCapturing();
    } else if (!enable && this.isActive) {
      this.isActive = false;
      this.stopCapturing();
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
      // Get the canvas and convert it to data URL
      const canvas = document.getElementById('canvas');
      const imageDataUrl = canvas.toDataURL('image/png');
      
      // Call the LLM with the screenshot and instructions
      await this.callLLM(imageDataUrl);
    } catch (error) {
      console.error("Error in AI capture process:", error);
    } finally {
      // Schedule the next capture if still active
      if (this.isActive) {
        this.interval = setTimeout(this.capture.bind(this), this.captureInterval);
      }
    }
  }
  
  async callLLM(imageDataUrl) {
    this.processingActions = true;
    
    try {
      const completion = await websim.chat.completions.create({
        messages: [
          {
            role: "system",
            content: `You are an AI that plays Gameboy games. You will be given a screenshot of a game and need to respond with what buttons to press.
            
Your task is to play the game based on the following instructions: ${this.instructions}

Respond with a JSON object that contains an array of actions to take.
Each action should include: 
- button: The button to press (A, B, UP, DOWN, LEFT, RIGHT, START, SELECT)
- duration: How long to hold it in milliseconds
- delay: How long to wait before this action in milliseconds

Example response:
{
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
        await this.processActions(response.actions);
      } catch (e) {
        console.error("Error processing AI response:", e);
        console.log("Raw response:", completion.content);
      }
    } catch (error) {
      console.error("Error calling LLM:", error);
    } finally {
      this.processingActions = false;
    }
  }
  
  async processActions(actions) {
    if (!actions || !actions.length) {
      console.log("No actions to process");
      return;
    }
    
    console.log("Processing actions:", actions);
    
    for (const action of actions) {
      // Wait for any delay
      if (action.delay && action.delay > 0) {
        await new Promise(resolve => setTimeout(resolve, action.delay));
      }
      
      // Press the button
      this.pressButton(action.button, true);
      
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
    console.log("AI instructions updated:", instructions);
  }
}