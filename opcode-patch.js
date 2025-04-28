/**
 * Opcode Patch for GameboyJS
 * 
 * This patch adds support for undocumented/missing opcodes like 0xFD
 * that might be used by some ROMs.
 */

(function() {
    // Wait until the document is loaded and GameboyJS is available
    function applyPatch() {
        if (!window.GameboyJS) {
            console.log("GameboyJS not found, waiting to apply opcode patch...");
            setTimeout(applyPatch, 300);
            return;
        }

        console.log("Applying opcode patch...");

        try {
            // Create NOP implementations for missing opcodes
            const missingOpcodes = [0xD3, 0xDB, 0xDD, 0xE3, 0xE4, 0xEB, 0xEC, 0xED, 0xF4, 0xFC, 0xFD];
            
            // Create an implementation that works like NOP but logs the event
            const nopWithLog = function(p) {
                console.log(`Executed undocumented opcode 0x${p.r.pc.toString(16)} at address 0x${(p.r.pc-1).toString(16)}`);
                p.clock.c += 4; // Standard NOP timing
            };
            
            // Add missing opcodes to the opcode map
            for (const opcode of missingOpcodes) {
                if (!GameboyJS.opcodeMap[opcode]) {
                    console.log(`Adding missing opcode implementation for 0x${opcode.toString(16).padStart(2, '0')}`);
                    GameboyJS.opcodeMap[opcode] = nopWithLog;
                }
            }
            
            // Fix the fetchOpcode function to handle invalid opcodes more gracefully
            const originalFetchOpcode = GameboyJS.CPU.prototype.fetchOpcode;
            GameboyJS.CPU.prototype.fetchOpcode = function() {
                const opcode = this.memory.rb(this.r.pc++);
                
                if (opcode === undefined) {
                    console.error(`Undefined opcode at address 0x${(this.r.pc-1).toString(16)}`);
                    return 0x00; // Return NOP as fallback
                }
                
                if (!GameboyJS.opcodeMap[opcode]) {
                    console.warn(`Unknown opcode 0x${opcode.toString(16)} at address 0x${(this.r.pc-1).toString(16)}, using NOP instead`);
                    return 0x00; // Return NOP as fallback
                }
                
                return opcode;
            };
            
            console.log("Opcode patch successfully applied");
        } catch (error) {
            console.error("Error applying opcode patch:", error);
        }
    }

    // Start the patching process
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();