use soroban_sdk::{contractevent, Address};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WaveStarted {
    #[topic]
    pub player: Address,
    pub expires_at_ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct TrickLanded {
    #[topic]
    pub player: Address,
    pub level: u32,
    pub points: u32,
    pub aggressive: bool,
    pub streak: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Wipeout {
    #[topic]
    pub player: Address,
    pub level: u32,
    pub lost_points: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct WaveExited {
    #[topic]
    pub player: Address,
    pub points: u32,
    pub perfect: bool,
    pub best_wave: u32,
}
