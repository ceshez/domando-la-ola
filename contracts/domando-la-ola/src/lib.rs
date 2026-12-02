#![no_std]

pub mod types;
pub mod errors;
pub mod events;
mod storage;

use soroban_sdk::{contract, contractimpl, Address, Env, Vec};
use errors::GameError;
use types::{LeaderboardEntry, PlayerStats, WaveSession};

#[contract]
pub struct DomandoLaOla;

#[contractimpl]
impl DomandoLaOla {
    pub fn exit_wave(env: Env, player: Address) -> Result<u32, GameError> {
        player.require_auth();
        let wave = storage::active(&env, &player).ok_or(GameError::NoActiveWave)?;
        save_wave(&env, &player, &wave, false)
    }

    pub fn paddle_in(env: Env, player: Address) -> Result<WaveSession, GameError> {
        player.require_auth();
        if storage::active(&env, &player).is_some() {
            return Err(GameError::WaveAlreadyActive);
        }
        let wave = WaveSession {
            points: 0, streak: 0, level: 1,
            expires_at_ledger: env.ledger().sequence().checked_add(storage::WAVE_LEDGERS).ok_or(GameError::ScoreOverflow)?,
        };
        storage::put_wave(&env, &player, &wave);
        events::WaveStarted { player, expires_at_ledger: wave.expires_at_ledger }.publish(&env);
        Ok(wave)
    }

    pub fn get_active_wave(env: Env, player: Address) -> Option<WaveSession> {
        storage::active(&env, &player)
    }

    pub fn get_player_stats(env: Env, player: Address) -> PlayerStats {
        storage::stats(&env, &player)
    }

    pub fn get_leaderboard(env: Env) -> Vec<LeaderboardEntry> {
        storage::leaderboard(&env)
    }
}

fn save_wave(env: &Env, player: &Address, wave: &WaveSession, perfect: bool) -> Result<u32, GameError> {
    if wave.points == 0 { return Err(GameError::NothingToSave); }
    let mut stats = storage::stats(env, player);
    stats.total_points = stats.total_points.checked_add(u64::from(wave.points)).ok_or(GameError::ScoreOverflow)?;
    stats.saved_waves = stats.saved_waves.checked_add(1).ok_or(GameError::ScoreOverflow)?;
    if perfect { stats.perfect_waves = stats.perfect_waves.checked_add(1).ok_or(GameError::ScoreOverflow)?; }
    if wave.points > stats.best_wave {
        stats.best_wave = wave.points;
        stats.record_ledger = env.ledger().sequence();
        let previous = storage::leaderboard(env);
        let mut board = Vec::new(env);
        let candidate = LeaderboardEntry { player: player.clone(), score: wave.points, achieved_at: stats.record_ledger };
        let mut inserted = false;
        for entry in previous.iter() {
            if entry.player == *player { continue; }
            // Strict comparison preserves incumbent order for equal scores.
            if !inserted && candidate.score > entry.score {
                board.push_back(candidate.clone());
                inserted = true;
            }
            board.push_back(entry);
        }
        if !inserted { board.push_back(candidate); }
        while board.len() > 5 { board.pop_back(); }
        if board != previous { storage::put_leaderboard(env, &board); }
    }
    storage::put_stats(env, player, &stats);
    storage::remove_wave(env, player);
    events::WaveExited { player: player.clone(), points: wave.points, perfect, best_wave: stats.best_wave }.publish(env);
    Ok(wave.points)
}
