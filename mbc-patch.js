/**
 * MBC-Patch.js
 * 
 * This is a direct patch for the MBC3 cartridge clock functionality
 * that silently ignores clock operations instead of throwing fatal errors
 */

(function() {
    // Wait for the GameboyJS object to be fully loaded
    function applyPatch() {
        console.log("Attempting to apply MBC3 clock patch...");
        
        if (!window.GameboyJS) {
            console.log("GameboyJS not found yet, waiting...");
            setTimeout(applyPatch, 500);
            return;
        }
        
        try {
            // Patch the UnimplementedException handling for cartridge clock
            const originalHandleException = GameboyJS.Gameboy.prototype.handleException;
            GameboyJS.Gameboy.prototype.handleException = function(e) {
                if (e instanceof GameboyJS.UnimplementedException && 
                    e.message === 'cartridge clock not supported') {
                    console.log("MBC3 clock error intercepted and ignored");
                    return; // Just ignore this error completely
                }
                
                // Call original handler for other errors
                return originalHandleException.call(this, e);
            };
            
            // Create a direct patch for MBC3's manageWrite method to silently handle clock operations
            const originalMbcGetInstance = GameboyJS.MBC.getMbcInstance;
            GameboyJS.MBC.getMbcInstance = function(memory, type) {
                const instance = originalMbcGetInstance.call(this, memory, type);
                
                // If this is an MBC3 type (0x0F-0x13), patch its manageWrite method
                if (type >= 0x0F && type <= 0x13) {
                    const originalManageWrite = instance.manageWrite;
                    
                    instance.manageWrite = function(addr, value) {
                        // Check if this is a clock register operation (0x6000-0x7FFF)
                        if ((addr & 0xF000) === 0x6000 || (addr & 0xF000) === 0x7000) {
                            // For latch clock data operations, just silently return
                            if (addr >= 0x6000 && addr <= 0x7FFF) {
                                return;
                            }
                        }
                        
                        // Call the original method for all other operations
                        return originalManageWrite.call(this, addr, value);
                    };
                    
                    console.log("MBC3 instance successfully patched");
                }
                
                return instance;
            };
            
            console.log("MBC3 clock patch successfully applied");
        } catch (e) {
            console.error("Error applying MBC3 patch:", e);
            // Don't retry indefinitely - limit to a few attempts
            if (window.mbcPatchAttempts === undefined) {
                window.mbcPatchAttempts = 1;
            } else {
                window.mbcPatchAttempts++;
            }
            
            if (window.mbcPatchAttempts < 5) {
                setTimeout(applyPatch, 1000);
            } else {
                console.error("Failed to apply MBC3 patch after multiple attempts. Some games may not work correctly.");
            }
        }
    }

    // Start the patching process when the document loads
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();