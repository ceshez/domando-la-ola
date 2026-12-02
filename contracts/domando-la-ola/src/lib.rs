#![no_std]

pub mod types;
pub mod errors;
pub mod events;
mod storage;

use soroban_sdk::contract;

#[contract]
pub struct DomandoLaOla;
