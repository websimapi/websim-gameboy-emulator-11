/**
 * opcode-patch.js
 * 
 * This patch adds handlers for undefined GameBoy CPU opcodes.
 * The GameBoy CPU has several undefined opcodes (0xD3, 0xDB, 0xDD, 0xE3, 0xE4, 0xEB, 0xEC, 0xED, 0xF4, 0xFC, 0xFD)
 * When emulating games that (accidentally or intentionally) use these opcodes, we need to handle them gracefully.
 */

(function() {
    // Wait for GameboyJS to be loaded
    function applyPatch() {
        if (!window.GameboyJS || !window.GameboyJS.opcodeMap) {
            console.log("Waiting for GameboyJS to load before applying opcode patch...");
            setTimeout(applyPatch, 100);
            return;
        }

        console.log("Applying undefined opcode patch...");

        // List of undefined opcodes that need handlers
        const undefinedOpcodes = [0xD3, 0xDB, 0xDD, 0xE3, 0xE4, 0xEB, 0xEC, 0xED, 0xF4, 0xFC, 0xFD];
        
        // Add a no-op handler for each undefined opcode
        undefinedOpcodes.forEach(opcode => {
            if (!GameboyJS.opcodeMap[opcode]) {
                GameboyJS.opcodeMap[opcode] = function(p) {
                    console.warn(`Encountered undefined opcode 0x${opcode.toString(16).toUpperCase()} at address 0x${(p.r.pc-1).toString(16)}. Treating as NOP.`);
                    // Most undefined opcodes are 1 byte and take 4 clock cycles
                    p.clock.c += 4;
                };
                console.log(`Added handler for undefined opcode: 0x${opcode.toString(16).toUpperCase()}`);
            }
        });
        
        // Patch the CPU.fetchOpcode method to be more resilient
        const originalFetchOpcode = GameboyJS.CPU.prototype.fetchOpcode;
        GameboyJS.CPU.prototype.fetchOpcode = function() {
            const opcode = this.memory.rb(this.r.pc++);
            
            if (opcode === undefined) {
                console.error(`Invalid memory read at ${(this.r.pc-1).toString(16)}`);
                return 0x00; // Return NOP as fallback
            }
            
            if (!GameboyJS.opcodeMap[opcode]) {
                console.error(`Unknown opcode ${opcode.toString(16)} at address ${(this.r.pc-1).toString(16)}`);
                return 0x00; // Return NOP as fallback
            }
            
            return opcode;
        };
        
        console.log("Undefined opcode patch applied successfully!");
    }

    // Apply the patch once the document is loaded
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();