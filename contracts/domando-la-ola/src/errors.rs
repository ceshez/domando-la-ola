use soroban_sdk::contracterror;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum GameError {
    WaveAlreadyActive = 1,
    NoActiveWave = 2,
    NothingToSave = 3,
    ScoreOverflow = 4,
    RiskLocked = 5,
}
