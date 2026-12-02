#![no_std]

pub mod errors;
pub mod events;
mod storage;
pub mod types;

use errors::GameError;
use soroban_sdk::{contract, contractimpl, Address, Env, Vec};
use types::{LeaderboardEntry, PlayerStats, TrickResult, WaveSession};

#[contract]
pub struct DomandoLaOla;

#[contractimpl]
impl DomandoLaOla {
    pub fn perform_trick(
        env: Env,
        player: Address,
        aggressive: bool,
    ) -> Result<TrickResult, GameError> {
        player.require_auth();
        let wave = storage::active(&env, &player).ok_or(GameError::NoActiveWave)?;
        if aggressive && wave.level == 1 {
            return Err(GameError::RiskLocked);
        }
        // Read both possible final-level dependencies before randomness so RPC
        // can discover archived profiles even when simulation predicts a fall.
        if wave.level == 5 {
            let _ = storage::stats(&env, &player);
            let _ = storage::leaderboard(&env);
        }
        let roll: u64 = env.prng().gen_range(0..100);
        resolve_trick(&env, &player, wave, aggressive, roll)
    }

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
            points: 0,
            streak: 0,
            level: 1,
            expires_at_ledger: env
                .ledger()
                .sequence()
                .checked_add(storage::WAVE_LEDGERS)
                .ok_or(GameError::ScoreOverflow)?,
        };
        storage::put_wave(&env, &player, &wave);
        events::WaveStarted {
            player,
            expires_at_ledger: wave.expires_at_ledger,
        }
        .publish(&env);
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

fn chance(level: u32, aggressive: bool) -> u64 {
    u64::from(if aggressive {
        70 - 10 * (level - 1)
    } else {
        80 - 12 * (level - 1)
    })
}

// Roll is supplied only by the host PRNG; this helper is not a contract method.
fn resolve_trick(
    env: &Env,
    player: &Address,
    mut wave: WaveSession,
    aggressive: bool,
    roll: u64,
) -> Result<TrickResult, GameError> {
    if aggressive && wave.level == 1 {
        return Err(GameError::RiskLocked);
    }
    if roll >= chance(wave.level, aggressive) {
        storage::remove_wave(env, player);
        events::Wipeout {
            player: player.clone(),
            level: wave.level,
            lost_points: wave.points,
        }
        .publish(env);
        return Ok(TrickResult::Wipeout(wave.points));
    }
    wave.points = if aggressive {
        wave.points
            .checked_add(200 * wave.level)
            .ok_or(GameError::ScoreOverflow)?
    } else {
        wave.points
            .checked_add(100 * wave.level)
            .ok_or(GameError::ScoreOverflow)?
    };
    wave.streak += 1;
    events::TrickLanded {
        player: player.clone(),
        level: wave.level,
        points: wave.points,
        aggressive,
        streak: wave.streak,
    }
    .publish(env);
    if wave.level == 5 {
        save_wave(env, player, &wave, true)?;
        return Ok(TrickResult::Perfect(wave.points));
    }
    wave.level += 1;
    wave.expires_at_ledger = env
        .ledger()
        .sequence()
        .checked_add(storage::WAVE_LEDGERS)
        .ok_or(GameError::ScoreOverflow)?;
    storage::put_wave(env, player, &wave);
    Ok(TrickResult::Landed(wave))
}

#[cfg(test)]
mod test;

fn save_wave(
    env: &Env,
    player: &Address,
    wave: &WaveSession,
    perfect: bool,
) -> Result<u32, GameError> {
    if wave.points == 0 {
        return Err(GameError::NothingToSave);
    }
    let mut stats = storage::stats(env, player);
    stats.total_points = stats
        .total_points
        .checked_add(u64::from(wave.points))
        .ok_or(GameError::ScoreOverflow)?;
    stats.saved_waves = stats
        .saved_waves
        .checked_add(1)
        .ok_or(GameError::ScoreOverflow)?;
    if perfect {
        stats.perfect_waves = stats
            .perfect_waves
            .checked_add(1)
            .ok_or(GameError::ScoreOverflow)?;
    }
    if wave.points > stats.best_wave {
        stats.best_wave = wave.points;
        stats.record_ledger = env.ledger().sequence();
        let previous = storage::leaderboard(env);
        let mut board = Vec::new(env);
        let candidate = LeaderboardEntry {
            player: player.clone(),
            score: wave.points,
            achieved_at: stats.record_ledger,
        };
        let mut inserted = false;
        for entry in previous.iter() {
            if entry.player == *player {
                continue;
            }
            // Strict comparison preserves incumbent order for equal scores.
            if !inserted && candidate.score > entry.score {
                board.push_back(candidate.clone());
                inserted = true;
            }
            board.push_back(entry);
        }
        if !inserted {
            board.push_back(candidate);
        }
        while board.len() > 5 {
            board.pop_back();
        }
        if board != previous {
            storage::put_leaderboard(env, &board);
        }
    }
    storage::put_stats(env, player, &stats);
    storage::remove_wave(env, player);
    events::WaveExited {
        player: player.clone(),
        points: wave.points,
        perfect,
        best_wave: stats.best_wave,
    }
    .publish(env);
    Ok(wave.points)
}
