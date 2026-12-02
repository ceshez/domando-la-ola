use super::*;
use soroban_sdk::{testutils::{Address as _, Events, Ledger, storage::{Instance, Persistent, Temporary}}, IntoVal};
use types::DataKey;

fn setup() -> (Env, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| {
        l.sequence_number = 100;
        l.min_temp_entry_ttl = 16;
        l.min_persistent_entry_ttl = 4096;
        l.max_entry_ttl = 1_000_000;
    });
    let id = env.register(DomandoLaOla, ());
    let player = Address::generate(&env);
    (env, id, player)
}

fn fixture(env: &Env, id: &Address, player: &Address, points: u32, level: u32) -> WaveSession {
    let wave = WaveSession { points, level, streak: level - 1, expires_at_ledger: env.ledger().sequence() + 50 };
    env.as_contract(id, || storage::put_wave(env, player, &wave));
    wave
}

#[test]
fn entry_views_isolation_and_errors() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    assert_eq!(c.get_player_stats(&p), PlayerStats::default());
    assert!(c.get_leaderboard().is_empty());
    assert_eq!(c.try_exit_wave(&p), Err(Ok(GameError::NoActiveWave)));
    assert_eq!(c.try_perform_trick(&p, &false), Err(Ok(GameError::NoActiveWave)));
    let wave = c.paddle_in(&p);
    assert_eq!(wave, WaveSession { points: 0, streak: 0, level: 1, expires_at_ledger: 150 });
    assert_eq!(env.auths()[0].0, p);
    assert_eq!(c.try_paddle_in(&p), Err(Ok(GameError::WaveAlreadyActive)));
    assert_eq!(c.try_exit_wave(&p), Err(Ok(GameError::NothingToSave)));
    let other = Address::generate(&env);
    assert!(c.get_active_wave(&other).is_none());
    c.paddle_in(&other);
    assert!(c.get_active_wave(&p).is_some());
}

#[test]
fn all_mutations_reject_missing_authorization() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    env.mock_auths(&[]);
    assert!(c.try_paddle_in(&p).is_err());
    fixture(&env, &id, &p, 100, 2);
    assert!(c.try_perform_trick(&p, &false).is_err());
    assert!(c.try_exit_wave(&p).is_err());
}

#[test]
fn exact_deadline_and_restart() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    c.paddle_in(&p);
    env.ledger().with_mut(|l| l.sequence_number = 149);
    assert!(c.get_active_wave(&p).is_some());
    env.ledger().with_mut(|l| l.sequence_number = 150);
    assert!(c.get_active_wave(&p).is_none());
    assert_eq!(c.try_perform_trick(&p, &true), Err(Ok(GameError::NoActiveWave)));
    assert_eq!(c.try_exit_wave(&p), Err(Ok(GameError::NoActiveWave)));
    assert_eq!(c.paddle_in(&p).expires_at_ledger, 200);
}

#[test]
fn network_minimum_does_not_extend_gameplay() {
    let (env, id, p) = setup();
    env.ledger().with_mut(|l| l.min_temp_entry_ttl = 720);
    let c = DomandoLaOlaClient::new(&env, &id);
    c.paddle_in(&p);
    env.ledger().with_mut(|l| l.sequence_number = 150);
    assert!(c.get_active_wave(&p).is_none());
    env.as_contract(&id, || {
        assert!(env.storage().temporary().has(&DataKey::ActiveWave(p.clone())));
        assert!(env.storage().temporary().get_ttl(&DataKey::ActiveWave(p.clone())) > 50);
    });
    c.paddle_in(&p);
}

#[test]
fn success_renews_ttl_without_writing_profile() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    let wave = c.paddle_in(&p);
    env.ledger().with_mut(|l| l.sequence_number = 140);
    env.as_contract(&id, || {
        resolve_trick(&env, &p, wave, false, 0).unwrap();
        assert_eq!(env.storage().temporary().get_ttl(&DataKey::ActiveWave(p.clone())), 50);
        assert!(!env.storage().persistent().has(&DataKey::PlayerStats(p.clone())));
    });
    assert_eq!(c.get_active_wave(&p).unwrap().expires_at_ledger, 190);
}
