//! Zero-Knowledge Cryptographic Core for StealthRelay Desktop Sync
//! Matches WebCrypto securityEngine.worker.ts exactly:
//! - Argon2id: m=64MB, t=3, p=1 (NIST SP 800-132 hardened)
//! - AES-256-GCM: 12-byte cryptographically random IV + 16-byte authentication tag
//! - SHA-256: Chunk integrity verification

use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use argon2::{Algorithm, Argon2, Params, Version};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

pub const CHUNK_SIZE: usize = 5 * 1024 * 1024; // 5MB streaming chunks

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct EncryptedChunk {
    pub index: usize,
    pub iv: String,
    pub hash: String,
    pub size: usize,
    pub data: Vec<u8>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct EncryptedFilePayload {
    pub file_id: String,
    pub file_name_encrypted: String,
    pub meta_iv: String,
    pub file_iv: String,
    pub total_chunks: usize,
    pub chunk_hashes: Vec<String>,
    pub file_size: u64,
}

pub struct CryptoEngine;

impl CryptoEngine {
    /// Derive 256-bit Key Encryption Key (KEK) using Argon2id (m=64MB, t=3, p=1)
    pub fn derive_kek(password: &str, salt: &[u8]) -> Result<[u8; 32], String> {
        let params = Params::new(65536, 3, 1, Some(32))
            .map_err(|e| format!("Argon2id params error: {}", e))?;
        let argon2 = Argon2::new(Algorithm::Argon2id, Version::V0x13, params);

        let mut output_key = [0u8; 32];
        argon2
            .hash_password_into(password.as_bytes(), salt, &mut output_key)
            .map_err(|e| format!("Argon2id derivation failed: {}", e))?;

        Ok(output_key)
    }

    /// Encrypt a single 5MB chunk with AES-256-GCM and compute its SHA-256 hash
    pub fn encrypt_chunk(
        chunk_data: &[u8],
        dek: &[u8; 32],
        chunk_index: usize,
    ) -> Result<EncryptedChunk, String> {
        let cipher = Aes256Gcm::new_from_slice(dek)
            .map_err(|e| format!("Cipher init failed: {}", e))?;

        let mut iv = [0u8; 12];
        rand::thread_rng().fill_bytes(&mut iv);
        let nonce = Nonce::from_slice(&iv);

        let ciphertext = cipher
            .encrypt(nonce, chunk_data)
            .map_err(|e| format!("AES-256-GCM encryption failed: {}", e))?;

        // Compute SHA-256 integrity hash of ciphertext chunk
        let mut hasher = Sha256::new();
        hasher.update(&ciphertext);
        let hash = hex::encode(hasher.finalize());

        Ok(EncryptedChunk {
            index: chunk_index,
            iv: base64::encode(iv),
            hash,
            size: ciphertext.len(),
            data: ciphertext,
        })
    }

    /// Decrypt a single 5MB chunk with AES-256-GCM and verify its SHA-256 hash
    pub fn decrypt_chunk(
        chunk: &EncryptedChunk,
        dek: &[u8; 32],
    ) -> Result<Vec<u8>, String> {
        // Verify SHA-256 integrity
        let mut hasher = Sha256::new();
        hasher.update(&chunk.data);
        let computed_hash = hex::encode(hasher.finalize());

        if computed_hash != chunk.hash {
            return Err("Chunk integrity mismatch: SHA-256 verification failed".into());
        }

        let cipher = Aes256Gcm::new_from_slice(dek)
            .map_err(|e| format!("Cipher init failed: {}", e))?;

        let iv_bytes = base64::decode(&chunk.iv)
            .map_err(|e| format!("Invalid IV encoding: {}", e))?;
        let nonce = Nonce::from_slice(&iv_bytes);

        let plaintext = cipher
            .decrypt(nonce, chunk.data.as_slice())
            .map_err(|e| format!("Decryption failed: {}", e))?;

        Ok(plaintext)
    }

    /// Encrypt metadata payload client-side so server sees zero filenames
    pub fn encrypt_metadata(
        metadata_json: &str,
        dek: &[u8; 32],
    ) -> Result<(String, String), String> {
        let cipher = Aes256Gcm::new_from_slice(dek)
            .map_err(|e| format!("Cipher init failed: {}", e))?;

        let mut iv = [0u8; 12];
        rand::thread_rng().fill_bytes(&mut iv);
        let nonce = Nonce::from_slice(&iv);

        let ciphertext = cipher
            .encrypt(nonce, metadata_json.as_bytes())
            .map_err(|e| format!("Meta encrypt failed: {}", e))?;

        Ok((base64::encode(ciphertext), base64::encode(iv)))
    }
}
