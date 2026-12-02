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
