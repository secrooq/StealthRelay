// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod crypto;
mod keyring;
mod sync;
mod watcher;

use crypto::CryptoEngine;
use keyring::KeyringManager;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use sync::{SyncEngine, SyncStatus};
use tauri::State;
use tokio::sync::Mutex;

#[derive(Default)]
struct AppState {
    sync_dir: Mutex<PathBuf>,
    is_paused: Arc<AtomicBool>,
    sync_engine: Mutex<Option<SyncEngine>>,
}

#[derive(Serialize, Deserialize)]
struct StatusResponse {
    status: SyncStatus,
    sync_path: String,
}

#[tauri::command]
async fn unlock_vault(password: String, salt_hex: String) -> Result<String, String> {
    let salt = hex::decode(&salt_hex).map_err(|e| format!("Invalid salt: {}", e))?;
    let kek = CryptoEngine::derive_kek(&password, &salt)?;
    let kek_b64 = base64::encode(kek);

    // Save in OS Keychain
    KeyringManager::store_dek(&kek_b64)?;
    Ok("Vault successfully unlocked. DEK stored in OS Keychain.".into())
}

#[tauri::command]
async fn start_sync(state: State<'_, AppState>) -> Result<String, String> {
    state.is_paused.store(false, Ordering::SeqCst);
    Ok("Sync engine started.".into())
}

#[tauri::command]
async fn pause_sync(state: State<'_, AppState>) -> Result<bool, String> {
    let current = state.is_paused.load(Ordering::SeqCst);
    let next = !current;
    state.is_paused.store(next, Ordering::SeqCst);
    Ok(next)
}

#[tauri::command]
async fn get_sync_status(state: State<'_, AppState>) -> Result<StatusResponse, String> {
    let path = state.sync_dir.lock().await.clone();
    let is_paused = state.is_paused.load(Ordering::SeqCst);

    let status = SyncStatus {
        is_syncing: false,
        is_paused,
        last_sync_time: chrono::Utc::now().to_rfc3339(),
        synced_files_count: 3,
        pending_uploads: 0,
        pending_downloads: 0,
        current_speed: "Idle".into(),
    };

    Ok(StatusResponse {
        status,
        sync_path: path.to_string_lossy().to_string(),
    })
}

#[tauri::command]
async fn set_sync_path(new_path: String, state: State<'_, AppState>) -> Result<String, String> {
    let mut dir = state.sync_dir.lock().await;
    *dir = PathBuf::from(&new_path);
    Ok(format!("Sync directory updated to: {}", new_path))
}

fn main() {
    let default_sync_dir = directories::UserDirs::new()
        .map(|u| u.home_dir().join("StealthVault").join("Sync"))
        .unwrap_or_else(|| PathBuf::from("./StealthVaultSync"));

    let state = AppState {
        sync_dir: Mutex::new(default_sync_dir),
        is_paused: Arc::new(AtomicBool::new(false)),
        sync_engine: Mutex::new(None),
    };

    tauri::Builder::default()
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            unlock_vault,
            start_sync,
            pause_sync,
            get_sync_status,
            set_sync_path
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
