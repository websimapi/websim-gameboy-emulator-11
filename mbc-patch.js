/**
 * MBC-Patch.js
 * 
 * This patch overrides the MBC3 controller implementation in GameboyJS
 * to fix the "cartridge clock not supported" error by providing a
 * basic implementation of the clock functionality.
 */

(function() {
    // Function to apply the patch
    function applyMBC3Patch() {
        if (!window.GameboyJS || !window.GameboyJS.MBC || !window.GameboyJS.MBC.MBC3) {
            console.error("Cannot apply MBC3 patch - GameboyJS.MBC.MBC3 not available yet");
            return false;
        }

        try {
            console.log("Applying MBC3 clock patch...");

            // Store the original MBC3 constructor
            const OriginalMBC3 = window.GameboyJS.MBC.MBC3;

            // Create a patched MBC3 controller
            window.GameboyJS.MBC.MBC3 = function(memory) {
                // Call the original constructor
                OriginalMBC3.call(this, memory);

                // Add clock registers
                this.clockRegisters = new Uint8Array(5); // RTC registers
                this.clockLatched = false;
                this.clockLatchData = new Uint8Array(5);
            };

            // Inherit from original MBC3
            window.GameboyJS.MBC.MBC3.prototype = Object.create(OriginalMBC3.prototype);
            
            // Fix constructor property
            window.GameboyJS.MBC.MBC3.prototype.constructor = window.GameboyJS.MBC.MBC3;

            // Override the manageWrite method
            const originalManageWrite = OriginalMBC3.prototype.manageWrite;
            window.GameboyJS.MBC.MBC3.prototype.manageWrite = function(addr, value) {
                switch (addr & 0xF000) {
                    case 0x6000: case 0x7000: // Latch clock data
                        // Simple implementation of clock latch without throwing exception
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
            const originalReadRam = OriginalMBC3.prototype.readRam;
            window.GameboyJS.MBC.MBC3.prototype.readRam = function(addr) {
                if (addr >= 0xA000 && addr <= 0xBFFF) {
                    const ramBankNumber = this.extRam.ramBank;
                    
                    // Check if trying to access RTC registers (0x08-0x0C)
                    if (ramBankNumber >= 0x08 && ramBankNumber <= 0x0C) {
                        // Return the latched clock data
                        return this.clockLatchData[ramBankNumber - 0x08];
                    }
                }
                
                // Call original method for normal RAM access
                return originalReadRam.call(this, addr);
            };

            console.log("MBC3 clock patch applied successfully");
            return true;
        } catch (e) {
            console.error("Error applying MBC3 patch:", e);
            return false;
        }
    }

    // Try to apply the patch with multiple retry attempts
    function attemptPatch(maxAttempts = 5, delay = 300) {
        let attempts = 0;
        
        function tryApplyPatch() {
            if (applyMBC3Patch()) {
                return; // Successfully applied
            }
            
            attempts++;
            if (attempts < maxAttempts) {
                console.log(`MBC3 patch attempt ${attempts} failed, retrying in ${delay}ms...`);
                setTimeout(tryApplyPatch, delay);
            } else {
                console.error(`Failed to apply MBC3 patch after ${maxAttempts} attempts`);
            }
        }
        
        tryApplyPatch();
    }

    // Check if document and GameboyJS are already loaded
    if (document.readyState === "complete" && window.GameboyJS) {
        attemptPatch();
    } else {
        // Wait for everything to load before applying patch
        window.addEventListener('load', function() {
            attemptPatch();
        });
    }
})();