use soroban_sdk::{contracttype, Address};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    ActiveWave(Address),
    PlayerStats(Address),
    Leaderboard,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WaveSession {
    pub points: u32,
    pub streak: u32,
    pub level: u32,
    pub expires_at_ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct PlayerStats {
    pub total_points: u64,
    pub best_wave: u32,
    pub saved_waves: u64,
    pub perfect_waves: u64,
    pub record_ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LeaderboardEntry {
    pub player: Address,
    pub score: u32,
    pub achieved_at: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum TrickResult {
    Landed(WaveSession),
    Wipeout(u32),
    Perfect(u32),
}
