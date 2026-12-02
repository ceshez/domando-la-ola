use super::*;
use soroban_sdk::testutils::{
    storage::{Instance, Persistent, Temporary},
    Address as _, Events, Ledger,
};
use types::DataKey;

fn setup() -> (Env, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| {
        l.sequence_number = 100;
        l.min_temp_entry_ttl = 1;
        l.min_persistent_entry_ttl = 4096;
        l.max_entry_ttl = 1_000_000;
    });
    let id = env.register(DomandoLaOla, ());
    let player = Address::generate(&env);
    (env, id, player)
}

fn fixture(env: &Env, id: &Address, player: &Address, points: u32, level: u32) -> WaveSession {
    let wave = WaveSession {
        points,
        level,
        streak: level - 1,
        expires_at_ledger: env.ledger().sequence() + storage::WAVE_LEDGERS,
    };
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
    assert_eq!(
        c.try_perform_trick(&p, &false),
        Err(Ok(GameError::NoActiveWave))
    );
    let wave = c.paddle_in(&p);
    assert_eq!(
        wave,
        WaveSession {
            points: 0,
            streak: 0,
            level: 1,
            expires_at_ledger: 115
        }
    );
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
    env.ledger().with_mut(|l| l.sequence_number = 114);
    assert!(c.get_active_wave(&p).is_some());
    env.ledger().with_mut(|l| l.sequence_number = 115);
    assert!(c.get_active_wave(&p).is_none());
    assert_eq!(
        c.try_perform_trick(&p, &true),
        Err(Ok(GameError::NoActiveWave))
    );
    assert_eq!(c.try_exit_wave(&p), Err(Ok(GameError::NoActiveWave)));
    assert_eq!(c.paddle_in(&p).expires_at_ledger, 130);
}

#[test]
fn network_minimum_does_not_extend_gameplay() {
    let (env, id, p) = setup();
    env.ledger().with_mut(|l| l.min_temp_entry_ttl = 720);
    let c = DomandoLaOlaClient::new(&env, &id);
    c.paddle_in(&p);
    env.ledger().with_mut(|l| l.sequence_number = 115);
    assert!(c.get_active_wave(&p).is_none());
    env.as_contract(&id, || {
        assert!(env
            .storage()
            .temporary()
            .has(&DataKey::ActiveWave(p.clone())));
        assert!(
            env.storage()
                .temporary()
                .get_ttl(&DataKey::ActiveWave(p.clone()))
                > storage::WAVE_LEDGERS
        );
    });
    c.paddle_in(&p);
}

#[test]
fn success_renews_ttl_without_writing_profile() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    let wave = c.paddle_in(&p);
    env.ledger().with_mut(|l| l.sequence_number = 114);
    env.as_contract(&id, || {
        resolve_trick(&env, &p, wave, false, 0).unwrap();
        assert_eq!(
            env.storage()
                .temporary()
                .get_ttl(&DataKey::ActiveWave(p.clone())),
            storage::WAVE_LEDGERS
        );
        assert!(!env
            .storage()
            .persistent()
            .has(&DataKey::PlayerStats(p.clone())));
    });
    assert_eq!(c.get_active_wave(&p).unwrap().expires_at_ledger, 129);
}

#[test]
fn every_level_and_strategy_probability_boundary() {
    assert_eq!(chance(1, false), 90);
    assert_eq!(chance(2, false), 80);
    assert_eq!(chance(3, false), 70);
    assert_eq!(chance(4, false), 60);
    assert_eq!(chance(5, false), 50);
    assert_eq!(chance(1, true), 70);
    assert_eq!(chance(2, true), 60);
    assert_eq!(chance(3, true), 45);
    assert_eq!(chance(4, true), 35);
    assert_eq!(chance(5, true), 25);
    for aggressive in [false, true] {
        let first_level = 1;
        for level in first_level..=5 {
            for lands in [true, false] {
                let (env, id, p) = setup();
                let wave = fixture(&env, &id, &p, 300, level);
                let roll = chance(level, aggressive) - u64::from(lands);
                let result = env.as_contract(&id, || {
                    resolve_trick(&env, &p, wave, aggressive, roll).unwrap()
                });
                let c = DomandoLaOlaClient::new(&env, &id);
                let expected = if aggressive {
                    300 + 200 * level
                } else {
                    300 + 100 * level
                };
                if !lands {
                    assert_eq!(result, TrickResult::Wipeout(300));
                    assert!(c.get_active_wave(&p).is_none());
                    assert_eq!(c.get_player_stats(&p), PlayerStats::default());
                } else if level == 5 {
                    assert_eq!(result, TrickResult::Perfect(expected));
                    assert_eq!(c.get_player_stats(&p).perfect_waves, 1);
                    assert!(c.get_active_wave(&p).is_none());
                } else {
                    let active = c.get_active_wave(&p).unwrap();
                    assert_eq!(active.points, expected);
                    assert_eq!(active.level, level + 1);
                    assert_eq!(active.streak, level);
                }
            }
        }
    }
    assert_eq!((chance(1, false), chance(5, false)), (90, 50));
    assert_eq!(
        (chance(1, true), chance(2, true), chance(5, true)),
        (70, 60, 25)
    );
}

#[test]
fn minimum_tube_and_perfect_event_order() {
    let (env, id, p) = setup();
    let first = env.as_contract(&id, || {
        resolve_trick(&env, &p, fixture(&env, &id, &p, 0, 1), false, 0).unwrap()
    });
    let mut wave = match first {
        TrickResult::Landed(wave) => {
            assert_eq!(wave.points, 100);
            assert_eq!(wave.level, 2);
            wave
        }
        _ => panic!("first carving should land"),
    };
    for level in 2..=5 {
        let result = env.as_contract(&id, || {
            resolve_trick(&env, &p, wave.clone(), true, 0).unwrap()
        });
        let expected = 100 + 200 * ((level * (level + 1) / 2) - 1);
        match result {
            TrickResult::Landed(next) => {
                assert_eq!(next.points, expected);
                wave = next;
            }
            TrickResult::Perfect(points) => assert_eq!(points, expected),
            _ => panic!("unexpected fall"),
        }
    }
    let events = env.events().all();
    let list = events.events();
    let soroban_sdk::xdr::ContractEventBody::V0(body) = &list[list.len() - 2].body;
    let topics = &body.topics;
    assert_eq!(
        topics[0],
        soroban_sdk::xdr::ScVal::Symbol("trick_landed".try_into().unwrap())
    );
    let soroban_sdk::xdr::ContractEventBody::V0(body) = &list[list.len() - 1].body;
    let topics = &body.topics;
    assert_eq!(
        topics[0],
        soroban_sdk::xdr::ScVal::Symbol("wave_exited".try_into().unwrap())
    );
    let c = DomandoLaOlaClient::new(&env, &id);
    assert_eq!(c.try_exit_wave(&p), Err(Ok(GameError::NoActiveWave)));
    assert_eq!(c.get_player_stats(&p).total_points, 2900);
}

#[test]
fn profile_accumulation_and_unique_stable_top_five() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    for score in [100, 200, 50] {
        fixture(&env, &id, &p, score, 2);
        c.exit_wave(&p);
    }
    assert_eq!(c.get_player_stats(&p).total_points, 350);
    assert_eq!(c.get_player_stats(&p).saved_waves, 3);
    assert_eq!(c.get_leaderboard().len(), 1);
    let mut players = Vec::new(&env);
    for score in [500, 400, 300, 200, 100, 500] {
        env.ledger().with_mut(|l| l.sequence_number += 1);
        let q = Address::generate(&env);
        fixture(&env, &id, &q, score, 2);
        c.exit_wave(&q);
        players.push_back(q);
    }
    let board = c.get_leaderboard();
    assert_eq!(board.len(), 5);
    assert_eq!(board.get(0).unwrap().player, players.get(0).unwrap());
    assert_eq!(board.get(1).unwrap().player, players.get(5).unwrap());
    assert_eq!(board.get(4).unwrap().player, p);
    fixture(&env, &id, &p, 900, 2);
    c.exit_wave(&p);
    assert_eq!(c.get_leaderboard().get(0).unwrap().player, p);
    assert_eq!(
        c.get_leaderboard().iter().filter(|e| e.player == p).count(),
        1
    );
}

#[test]
fn ttl_targets_and_read_methods_do_not_extend() {
    let (env, id, p) = setup();
    let c = DomandoLaOlaClient::new(&env, &id);
    fixture(&env, &id, &p, 100, 2);
    c.exit_wave(&p);
    env.as_contract(&id, || {
        assert_eq!(
            env.storage()
                .persistent()
                .get_ttl(&DataKey::PlayerStats(p.clone())),
            storage::PROFILE_TTL
        );
        assert_eq!(env.storage().instance().get_ttl(), storage::BOARD_TTL);
    });
    env.ledger().with_mut(|l| l.sequence_number += 20);
    c.get_player_stats(&p);
    c.get_leaderboard();
    c.get_active_wave(&p);
    fixture(&env, &id, &p, 50, 2);
    c.exit_wave(&p);
    env.as_contract(&id, || {
        assert_eq!(env.storage().instance().get_ttl(), storage::BOARD_TTL - 20);
        assert_eq!(
            env.storage()
                .persistent()
                .get_ttl(&DataKey::PlayerStats(p.clone())),
            storage::PROFILE_TTL
        );
    });
}

#[test]
fn overflow_is_atomic() {
    let (env, id, p) = setup();
    fixture(&env, &id, &p, 100, 2);
    env.as_contract(&id, || {
        storage::put_stats(
            &env,
            &p,
            &PlayerStats {
                total_points: u64::MAX,
                ..PlayerStats::default()
            },
        )
    });
    let c = DomandoLaOlaClient::new(&env, &id);
    assert_eq!(c.try_exit_wave(&p), Err(Ok(GameError::ScoreOverflow)));
    assert_eq!(c.get_active_wave(&p).unwrap().points, 100);
    assert!(c.get_leaderboard().is_empty());
}

#[test]
fn public_prng_path_covers_both_results() {
    let mut wins = 0;
    let mut falls = 0;
    let (env, id, p) = setup();
    for _ in 0..40u8 {
        env.as_contract(&id, || storage::remove_wave(&env, &p));
        fixture(&env, &id, &p, 0, 1);
        let c = DomandoLaOlaClient::new(&env, &id);
        match c.perform_trick(&p, &true) {
            TrickResult::Landed(wave) => {
                assert_eq!(wave.points, 200);
                wins += 1;
            }
            TrickResult::Wipeout(points) => {
                assert_eq!(points, 0);
                falls += 1;
            }
            _ => panic!("invalid first-maneuver result"),
        }
    }
    assert!(wins > 0 && falls > 0);
}
