//! Native OS Keychain Manager for StealthRelay Desktop Client
//! Integrates with macOS Keychain, Windows Credential Manager, and Linux Secret Service.

use keyring::Entry;

const SERVICE_NAME: &str = "stealthrelay-vault";
const KEY_NAME: &str = "vault-dek-material";

pub struct KeyringManager;

impl KeyringManager {
    /// Save the derived DEK (base64 string) safely in the operating system's native keychain
    pub fn store_dek(dek_base64: &str) -> Result<(), String> {
        let entry = Entry::new(SERVICE_NAME, KEY_NAME)
            .map_err(|e| format!("Failed to access OS keychain entry: {}", e))?;
        entry
            .set_password(dek_base64)
            .map_err(|e| format!("Failed to write to OS keychain: {}", e))?;
        Ok(())
    }

    /// Retrieve the derived DEK from the operating system's native keychain
    pub fn retrieve_dek() -> Result<Option<String>, String> {
        let entry = Entry::new(SERVICE_NAME, KEY_NAME)
            .map_err(|e| format!("Failed to access OS keychain entry: {}", e))?;
        match entry.get_password() {
            Ok(pwd) => Ok(Some(pwd)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("Keychain error: {}", e)),
        }
    }

    /// Delete stored DEK upon manual logout or zeroization
    pub fn purge_dek() -> Result<(), String> {
        let entry = Entry::new(SERVICE_NAME, KEY_NAME)
            .map_err(|e| format!("Failed to access OS keychain entry: {}", e))?;
        let _ = entry.delete_password();
        Ok(())
    }
}
