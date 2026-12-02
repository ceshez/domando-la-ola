use crate::types::{DataKey, LeaderboardEntry, PlayerStats, WaveSession};
use soroban_sdk::{Address, Env, Vec};

/// Logical gameplay lifetime. Network storage minima may be longer; never
/// equate this deadline with physical eviction. About 75 seconds at five seconds/ledger.
pub const WAVE_LEDGERS: u32 = 15;
/// Target retention after saving, approximately 30 days at five seconds/ledger.
pub const PROFILE_TTL: u32 = 518_400;
/// Target retention after a podium change, approximately seven days.
pub const BOARD_TTL: u32 = 120_960;

pub fn active(env: &Env, player: &Address) -> Option<WaveSession> {
    let wave: Option<WaveSession> = env
        .storage()
        .temporary()
        .get(&DataKey::ActiveWave(player.clone()));
    wave.filter(|wave| env.ledger().sequence() < wave.expires_at_ledger)
}

pub fn put_wave(env: &Env, player: &Address, wave: &WaveSession) {
    let key = DataKey::ActiveWave(player.clone());
    env.storage().temporary().set(&key, wave);
    env.storage()
        .temporary()
        .extend_ttl(&key, WAVE_LEDGERS, WAVE_LEDGERS);
}

pub fn remove_wave(env: &Env, player: &Address) {
    env.storage()
        .temporary()
        .remove(&DataKey::ActiveWave(player.clone()));
}

pub fn stats(env: &Env, player: &Address) -> PlayerStats {
    env.storage()
        .persistent()
        .get(&DataKey::PlayerStats(player.clone()))
        .unwrap_or_default()
}

pub fn put_stats(env: &Env, player: &Address, stats: &PlayerStats) {
    let key = DataKey::PlayerStats(player.clone());
    env.storage().persistent().set(&key, stats);
    env.storage()
        .persistent()
        .extend_ttl(&key, PROFILE_TTL, PROFILE_TTL);
}

pub fn leaderboard(env: &Env) -> Vec<LeaderboardEntry> {
    env.storage()
        .instance()
        .get(&DataKey::Leaderboard)
        .unwrap_or(Vec::new(env))
}

pub fn put_leaderboard(env: &Env, board: &Vec<LeaderboardEntry>) {
    env.storage().instance().set(&DataKey::Leaderboard, board);
    env.storage().instance().extend_ttl(BOARD_TTL, BOARD_TTL);
}
