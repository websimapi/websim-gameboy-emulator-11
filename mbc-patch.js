/**
 * MBC-Patch.js
 * 
 * This patch fixes the MBC3 clock issue by directly modifying the MBC3 manageWrite method
 * to handle clock register operations without throwing exceptions.
 */

(function() {
    // Flag to track if the patch has been successfully applied
    let patchApplied = false;
    
    function applyPatch() {
        console.log("Attempting to apply MBC3 clock patch...");
        
        try {
            // First, patch the UnimplementedException handling to make cartridge clock errors non-fatal
            const originalHandleException = GameboyJS.Gameboy.prototype.handleException;
            GameboyJS.Gameboy.prototype.handleException = function(e) {
                // Check if this is a cartridge clock not supported error
                if (e instanceof GameboyJS.UnimplementedException && 
                    e.message === 'cartridge clock not supported') {
                    console.log("MBC3 clock error intercepted");
                    e.fatal = false; // Make it non-fatal
                    return; // Don't propagate this error
                }
                
                // Call original handler for other errors
                return originalHandleException.call(this, e);
            };
            
            // Create a direct patch for the MBC3 manageWrite method
            if (GameboyJS.MBC && GameboyJS.MBC.getMbcInstance) {
                // Override the MBC3 class if it exists
                const originalMBC3ManageWrite = GameboyJS.MBC3.prototype.manageWrite;
                
                if (originalMBC3ManageWrite) {
                    GameboyJS.MBC3.prototype.manageWrite = function(addr, value) {
                        // Check if this is a clock register operation
                        if ((addr & 0xF000) === 0x6000 || (addr & 0xF000) === 0x7000) {
                            // Simply ignore the clock register operations
                            return;
                        }
                        
                        // For all other operations, call the original method
                        return originalMBC3ManageWrite.call(this, addr, value);
                    };
                    
                    console.log("MBC3 manageWrite method patched successfully");
                    patchApplied = true;
                }
            }
            
            // Alternative approach: patch at MBC creation time
            const originalGetMbcInstance = GameboyJS.MBC.getMbcInstance;
            GameboyJS.MBC.getMbcInstance = function(memory, type) {
                // Get the original instance
                const mbcInstance = originalGetMbcInstance.call(this, memory, type);
                
                // Check if this is an MBC3 type (0x0F-0x13)
                if (type >= 0x0F && type <= 0x13 && mbcInstance.manageWrite) {
                    const originalManageWrite = mbcInstance.manageWrite;
                    
                    mbcInstance.manageWrite = function(addr, value) {
                        if ((addr & 0xF000) === 0x6000 || (addr & 0xF000) === 0x7000) {
                            // This is a clock latch operation, ignore it
                            return;
                        }
                        
                        // Call original for other operations
                        return originalManageWrite.call(this, addr, value);
                    };
                    
                    console.log("MBC3 instance patched at creation time");
                    patchApplied = true;
                }
                
                return mbcInstance;
            };
            
            // If we've reached this point, at least the exception handler has been patched
            console.log("MBC3 clock patch applied successfully");
            patchApplied = true;
        } catch (e) {
            console.error("Error applying MBC3 patch:", e);
        }
    }

    // Apply the patch when the page loads
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();