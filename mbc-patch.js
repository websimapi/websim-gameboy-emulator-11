/**
 * MBC-Patch.js
 * 
 * This patch overrides the MBC3 controller implementation in GameboyJS
 * to fix the "cartridge clock not supported" error by providing a
 * basic implementation of the clock functionality.
 */

(function() {
    // Wait for the GameboyJS object to be fully loaded
    window.addEventListener('load', function() {
        if (!GameboyJS || !GameboyJS.MBC) {
            console.error("GameboyJS not loaded or MBC not available");
            return;
        }

        console.log("Applying MBC3 clock patch...");

        // Store the original MBC3 constructor
        const OriginalMBC3 = GameboyJS.MBC.MBC3;

        // Create a patched MBC3 controller
        GameboyJS.MBC.MBC3 = function(memory) {
            // Call the original constructor
            OriginalMBC3.call(this, memory);

            // Add clock registers
            this.clockRegisters = new Uint8Array(5); // RTC registers
            this.clockLatched = false;
            this.clockLatchData = new Uint8Array(5);
        };

        // Inherit from original MBC3
        GameboyJS.MBC.MBC3.prototype = Object.create(OriginalMBC3.prototype);

        // Override the manageWrite method
        const originalManageWrite = GameboyJS.MBC.MBC3.prototype.manageWrite;
        GameboyJS.MBC.MBC3.prototype.manageWrite = function(addr, value) {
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
        const originalReadRam = GameboyJS.MBC.MBC3.prototype.readRam;
        GameboyJS.MBC.MBC3.prototype.readRam = function(addr) {
            if (addr >= 0xA000 && addr <= 0xBFFF) {
                // Fix: Check if extRam exists before accessing its properties
                const ramBankNumber = (this.extRam && typeof this.extRam.ramBank !== 'undefined') 
                    ? this.extRam.ramBank 
                    : 0;
                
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
    });
})();