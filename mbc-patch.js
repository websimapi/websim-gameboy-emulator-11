/**
 * MBC-Patch.js
 * 
 * This patch overrides the MBC3 controller implementation in GameboyJS
 * to fix the "cartridge clock not supported" error by providing a
 * basic implementation of the clock functionality.
 */

(function() {
    // Apply patch after a short delay to ensure GameboyJS is loaded
    function applyPatch() {
        // Check if GameboyJS is loaded
        if (!window.GameboyJS) {
            console.log("GameboyJS not found, waiting...");
            setTimeout(applyPatch, 300);
            return;
        }

        console.log("Applying MBC3 clock patch...");
        
        try {
            // Directly patch the MBC3.prototype.manageWrite method
            if (GameboyJS.MBC && GameboyJS.MBC.MBC3) {
                const originalManageWrite = GameboyJS.MBC.MBC3.prototype.manageWrite;
                
                // Add clock registers to MBC3 instances
                const originalMBC3Constructor = GameboyJS.MBC.MBC3;
                GameboyJS.MBC.MBC3 = function(memory) {
                    originalMBC3Constructor.call(this, memory);
                    // Add clock registers
                    this.clockRegisters = new Uint8Array(5); // RTC registers: seconds, minutes, hours, days low, days high
                    this.clockLatched = false;
                    this.clockLatchData = new Uint8Array(5);
                };
                
                // Maintain prototype chain
                GameboyJS.MBC.MBC3.prototype = Object.create(originalMBC3Constructor.prototype);
                GameboyJS.MBC.MBC3.prototype.constructor = GameboyJS.MBC.MBC3;
                
                // Override the manageWrite method to handle clock operations
                GameboyJS.MBC.MBC3.prototype.manageWrite = function(addr, value) {
                    switch (addr & 0xF000) {
                        case 0x6000: case 0x7000: // Latch clock data
                            // Simple implementation of clock latch
                            if (value === 0x00 && this.clockLatched === true) {
                                this.clockLatched = false;
                            } else if (value === 0x01 && this.clockLatched === false) {
                                this.clockLatched = true;
                                // Copy current clock data to latch registers
                                for (let i = 0; i < 5; i++) {
                                    this.clockLatchData[i] = this.clockRegisters[i];
                                }
                            }
                            break;
                        default:
                            // Call the original method for other address ranges
                            return originalManageWrite.call(this, addr, value);
                    }
                };
                
                // Override readRam to handle RTC register reads
                const originalReadRam = GameboyJS.MBC.MBC3.prototype.readRam;
                GameboyJS.MBC.MBC3.prototype.readRam = function(addr) {
                    if (addr >= 0xA000 && addr <= 0xBFFF) {
                        const ramBankNumber = this.extRam.ramBank;
                        
                        // Check if trying to access RTC registers (0x08-0x0C)
                        if (ramBankNumber >= 0x08 && ramBankNumber <= 0x0C) {
                            return this.clockLatchData[ramBankNumber - 0x08];
                        }
                    }
                    
                    // Call original method for normal RAM access
                    return originalReadRam.call(this, addr);
                };
                
                console.log("MBC3 clock patch applied successfully");
            } else {
                console.error("GameboyJS.MBC.MBC3 not found");
                // Retry after a delay
                setTimeout(applyPatch, 300);
            }
        } catch (e) {
            console.error("Error applying MBC3 patch:", e);
            // Retry after a delay
            setTimeout(applyPatch, 300);
        }
    }

    // Wait for the page to load before trying to apply the patch
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();