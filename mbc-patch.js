/**
 * MBC-Patch.js
 * 
 * This patch fixes the MBC3 clock issue by directly modifying the MBC3 manageWrite method
 * to silently ignore clock register operations instead of throwing exceptions.
 */

(function() {
    // Flag to track if the patch has been successfully applied
    let patchApplied = false;
    
    function applyPatch() {
        console.log("Attempting to apply MBC3 clock patch...");
        
        try {
            // First check if GameboyJS is defined
            if (typeof GameboyJS === 'undefined') {
                console.log("GameboyJS not defined yet, will retry later");
                if (!patchApplied) {
                    setTimeout(applyPatch, 1000);
                }
                return;
            }
            
            // 1. First, patch the UnimplementedException handling to make cartridge clock errors non-fatal
            if (GameboyJS.Gameboy && GameboyJS.Gameboy.prototype) {
                const originalHandleException = GameboyJS.Gameboy.prototype.handleException;
                GameboyJS.Gameboy.prototype.handleException = function(e) {
                    // Check if this is a cartridge clock not supported error
                    if (e instanceof GameboyJS.UnimplementedException && 
                        e.message === 'cartridge clock not supported') {
                        console.log("MBC3 clock error intercepted and suppressed");
                        e.fatal = false; // Make it non-fatal
                        return; // Don't propagate this error
                    }
                    
                    // Call original handler for other errors
                    return originalHandleException.call(this, e);
                };
                console.log("Exception handler patched successfully");
            } else {
                console.log("GameboyJS.Gameboy.prototype not found, will retry");
                if (!patchApplied) {
                    setTimeout(applyPatch, 1000);
                }
                return;
            }
            
            // 2. Patch the MBC3 class directly
            if (GameboyJS.MBC) {
                // Make sure MBC is available
                const originalMBC3ManageWrite = GameboyJS.MBC.MBC3 ? 
                    GameboyJS.MBC.MBC3.prototype.manageWrite : null;
                
                if (originalMBC3ManageWrite) {
                    // Patch the MBC3 manageWrite method directly
                    GameboyJS.MBC.MBC3.prototype.manageWrite = function(addr, value) {
                        // Check if this is a clock register operation (0x6000-0x7FFF)
                        if ((addr & 0xF000) === 0x6000 || (addr & 0xF000) === 0x7000) {
                            // Just silently ignore clock operations
                            return;
                        }
                        
                        // For all other operations, call the original method
                        return originalMBC3ManageWrite.call(this, addr, value);
                    };
                    
                    console.log("MBC3 manageWrite patched successfully");
                    patchApplied = true;
                } else {
                    // If we can't find MBC3, patch the MBC.getMbcInstance method instead
                    const originalGetMbcInstance = GameboyJS.MBC.getMbcInstance;
                    
                    GameboyJS.MBC.getMbcInstance = function(memory, type) {
                        // Call the original function to get the MBC instance
                        const instance = originalGetMbcInstance.call(this, memory, type);
                        
                        // Only patch MBC3 types (0x0F-0x13)
                        if (type >= 0x0F && type <= 0x13) {
                            // Save the original manageWrite method
                            const originalManageWrite = instance.manageWrite;
                            
                            // Replace with our patched version
                            instance.manageWrite = function(addr, value) {
                                // Check if this is a clock register operation
                                if ((addr & 0xF000) === 0x6000 || (addr & 0xF000) === 0x7000) {
                                    // Just ignore clock register operations
                                    return;
                                }
                                
                                // For all other operations, call the original method
                                return originalManageWrite.call(this, addr, value);
                            };
                            
                            console.log("MBC3 instance patched through getMbcInstance");
                        }
                        
                        return instance;
                    };
                    
                    patchApplied = true;
                    console.log("MBC3 clock patch applied through getMbcInstance");
                }
            } else {
                console.log("GameboyJS.MBC not found, will retry later");
                if (!patchApplied) {
                    setTimeout(applyPatch, 1000);
                }
                return;
            }
            
            console.log("MBC3 clock patch completed successfully");
            
        } catch (e) {
            console.error("Error applying MBC3 patch:", e);
            if (!patchApplied) {
                setTimeout(applyPatch, 1000); // Retry after 1 second
            }
        }
    }

    // Apply the patch when the page loads
    if (document.readyState === 'complete') {
        applyPatch();
    } else {
        window.addEventListener('load', applyPatch);
    }
})();