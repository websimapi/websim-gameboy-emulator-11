/**
 * MBC-Patch.js
 * 
 * This patch directly modifies the UnimplementedException handling for MBC3 clock support
 * by providing a dummy implementation that prevents the error.
 */

(function() {
    // This flag helps track if the patch has been successfully applied
    let patchApplied = false;
    
    function applyPatch() {
        console.log("Attempting to apply MBC3 clock patch...");
        
        // Check if GameboyJS is loaded
        if (!window.GameboyJS) {
            console.log("GameboyJS not found, waiting...");
            setTimeout(applyPatch, 300);
            return;
        }
        
        try {
            // First, monitor and patch the core UnimplementedException handling
            // This is a direct approach that will catch the exception regardless of MBC structure
            const originalHandleException = GameboyJS.Gameboy.prototype.handleException;
            GameboyJS.Gameboy.prototype.handleException = function(e) {
                // Check if this is a cartridge clock not supported error
                if (e instanceof GameboyJS.UnimplementedException && 
                    e.message === 'cartridge clock not supported') {
                    // Suppress this specific error
                    console.log("MBC3 clock error intercepted and suppressed");
                    if (e.fatal === true) {
                        e.fatal = false; // Make it non-fatal
                    }
                }
                
                // Call original handler for other errors
                return originalHandleException.call(this, e);
            };
            
            // Also directly patch the MBC3 manageWrite method if possible
            if (GameboyJS.MBC && typeof GameboyJS.MBC.getMbcInstance === 'function') {
                // Store the original getMbcInstance function
                const originalGetMbcInstance = GameboyJS.MBC.getMbcInstance;
                
                // Override to intercept MBC3 instance creation
                GameboyJS.MBC.getMbcInstance = function(memory, type) {
                    // Get the original instance
                    const instance = originalGetMbcInstance.call(this, memory, type);
                    
                    // Check if this is an MBC3 type (0x0F-0x13)
                    if (type >= 0x0F && type <= 0x13) {
                        // Add clock registers if they don't exist
                        if (!instance.clockRegisters) {
                            instance.clockRegisters = new Uint8Array(5); // seconds, minutes, hours, days low, days high
                            instance.clockLatched = false;
                            instance.clockLatchData = new Uint8Array(5);
                        }
                        
                        // Override the manageWrite method to handle clock operations
                        const originalManageWrite = instance.manageWrite;
                        instance.manageWrite = function(addr, value) {
                            if ((addr & 0xF000) === 0x6000 || (addr & 0xF000) === 0x7000) {
                                // Handle clock latch operations
                                if (value === 0x00 && this.clockLatched === true) {
                                    this.clockLatched = false;
                                    return;
                                } else if (value === 0x01 && this.clockLatched === false) {
                                    this.clockLatched = true;
                                    // Copy current clock data to latch registers
                                    for (let i = 0; i < 5; i++) {
                                        this.clockLatchData[i] = this.clockRegisters[i];
                                    }
                                    return;
                                }
                            }
                            
                            // Call the original method for other address ranges
                            return originalManageWrite.call(this, addr, value);
                        };
                        
                        // Override readRam to handle RTC register reads
                        const originalReadRam = instance.readRam;
                        instance.readRam = function(addr) {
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
                    }
                    
                    return instance;
                };
                
                patchApplied = true;
                console.log("MBC3 clock patch applied successfully");
            } else {
                console.log("MBC structure not found, but exception handler patched");
                patchApplied = true;
            }
        } catch (e) {
            console.error("Error applying MBC3 patch:", e);
            // Retry after a delay if not successful
            if (!patchApplied) {
                setTimeout(applyPatch, 300);
            }
        }
    }

    // Wait for the page to load before trying to apply the patch
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();