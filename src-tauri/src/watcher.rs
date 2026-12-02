//! Native File System Watcher using notify-rs (MIT)
//! Watches ~/StealthVault/Sync on Mac/Linux/Windows with event debouncing.

use notify::{Config, Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::path::{Path, PathBuf};
use std::sync::mpsc::{channel, Receiver};
use std::time::Duration;

pub struct SyncWatcher {
    _watcher: RecommendedWatcher,
    pub rx: Receiver<notify::Result<Event>>,
    pub sync_dir: PathBuf,
}

impl SyncWatcher {
    /// Initialize file watcher on the given directory
    pub fn new(sync_dir: PathBuf) -> Result<Self, String> {
        if !sync_dir.exists() {
            std::fs::create_dir_all(&sync_dir)
                .map_err(|e| format!("Failed to create sync directory: {}", e))?;
        }

        let (tx, rx) = channel();

        let mut watcher = RecommendedWatcher::new(
            move |res| {
                let _ = tx.send(res);
            },
            Config::default().with_poll_interval(Duration::from_millis(250)),
        )
        .map_err(|e| format!("Watcher creation error: {}", e))?;

        watcher
            .watch(&sync_dir, RecursiveMode::Recursive)
            .map_err(|e| format!("Failed to watch directory: {}", e))?;

        Ok(Self {
            _watcher: watcher,
            rx,
            sync_dir,
        })
    }

    /// Check if an event corresponds to a file change (Create, Modify, Remove)
    pub fn is_actionable(event: &Event) -> bool {
        matches!(
            event.kind,
            EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_)
        )
    }
}
