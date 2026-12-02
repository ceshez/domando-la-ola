import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}




export type DataKey = {tag: "ActiveWave", values: readonly [string]} | {tag: "PlayerStats", values: readonly [string]} | {tag: "Leaderboard", values: void};


export interface PlayerStats {
  best_wave: u32;
  perfect_waves: u64;
  record_ledger: u32;
  saved_waves: u64;
  total_points: u64;
}

export type TrickResult = {tag: "Landed", values: readonly [WaveSession]} | {tag: "Wipeout", values: readonly [u32]} | {tag: "Perfect", values: readonly [u32]};


export interface WaveSession {
  expires_at_ledger: u32;
  level: u32;
  points: u32;
  streak: u32;
}


export interface LeaderboardEntry {
  achieved_at: u32;
  player: string;
  score: u32;
}

export const GameError = {
  1: {message:"WaveAlreadyActive"},
  2: {message:"NoActiveWave"},
  3: {message:"NothingToSave"},
  4: {message:"ScoreOverflow"},
  5: {message:"RiskLocked"}
}





export interface Client {
  /**
   * Construct and simulate a exit_wave transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  exit_wave: ({player}: {player: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u32>>>

  /**
   * Construct and simulate a paddle_in transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  paddle_in: ({player}: {player: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<WaveSession>>>

  /**
   * Construct and simulate a perform_trick transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  perform_trick: ({player, aggressive}: {player: string, aggressive: boolean}, options?: MethodOptions) => Promise<AssembledTransaction<Result<TrickResult>>>

  /**
   * Construct and simulate a get_active_wave transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_active_wave: ({player}: {player: string}, options?: MethodOptions) => Promise<AssembledTransaction<Option<WaveSession>>>

  /**
   * Construct and simulate a get_leaderboard transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_leaderboard: (options?: MethodOptions) => Promise<AssembledTransaction<Array<LeaderboardEntry>>>

  /**
   * Construct and simulate a get_player_stats transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_player_stats: ({player}: {player: string}, options?: MethodOptions) => Promise<AssembledTransaction<PlayerStats>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAAAAAAAAAAAJZXhpdF93YXZlAAAAAAAAAQAAAAAAAAAGcGxheWVyAAAAAAATAAAAAQAAA+kAAAAEAAAH0AAAAAlHYW1lRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAJcGFkZGxlX2luAAAAAAAAAQAAAAAAAAAGcGxheWVyAAAAAAATAAAAAQAAA+kAAAfQAAAAC1dhdmVTZXNzaW9uAAAAB9AAAAAJR2FtZUVycm9yAAAA",
        "AAAAAAAAAAAAAAANcGVyZm9ybV90cmljawAAAAAAAAIAAAAAAAAABnBsYXllcgAAAAAAEwAAAAAAAAAKYWdncmVzc2l2ZQAAAAAAAQAAAAEAAAPpAAAH0AAAAAtUcmlja1Jlc3VsdAAAAAfQAAAACUdhbWVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAPZ2V0X2FjdGl2ZV93YXZlAAAAAAEAAAAAAAAABnBsYXllcgAAAAAAEwAAAAEAAAPoAAAH0AAAAAtXYXZlU2Vzc2lvbgA=",
        "AAAAAAAAAAAAAAAPZ2V0X2xlYWRlcmJvYXJkAAAAAAAAAAABAAAD6gAAB9AAAAAQTGVhZGVyYm9hcmRFbnRyeQ==",
        "AAAAAAAAAAAAAAAQZ2V0X3BsYXllcl9zdGF0cwAAAAEAAAAAAAAABnBsYXllcgAAAAAAEwAAAAEAAAfQAAAAC1BsYXllclN0YXRzAA==",
        "AAAAAgAAAAAAAAAAAAAAB0RhdGFLZXkAAAAAAwAAAAEAAAAAAAAACkFjdGl2ZVdhdmUAAAAAAAEAAAATAAAAAQAAAAAAAAALUGxheWVyU3RhdHMAAAAAAQAAABMAAAAAAAAAAAAAAAtMZWFkZXJib2FyZAA=",
        "AAAAAQAAAAAAAAAAAAAAC1BsYXllclN0YXRzAAAAAAUAAAAAAAAACWJlc3Rfd2F2ZQAAAAAAAAQAAAAAAAAADXBlcmZlY3Rfd2F2ZXMAAAAAAAAGAAAAAAAAAA1yZWNvcmRfbGVkZ2VyAAAAAAAABAAAAAAAAAALc2F2ZWRfd2F2ZXMAAAAABgAAAAAAAAAMdG90YWxfcG9pbnRzAAAABg==",
        "AAAAAgAAAAAAAAAAAAAAC1RyaWNrUmVzdWx0AAAAAAMAAAABAAAAAAAAAAZMYW5kZWQAAAAAAAEAAAfQAAAAC1dhdmVTZXNzaW9uAAAAAAEAAAAAAAAAB1dpcGVvdXQAAAAAAQAAAAQAAAABAAAAAAAAAAdQZXJmZWN0AAAAAAEAAAAE",
        "AAAAAQAAAAAAAAAAAAAAC1dhdmVTZXNzaW9uAAAAAAQAAAAAAAAAEWV4cGlyZXNfYXRfbGVkZ2VyAAAAAAAABAAAAAAAAAAFbGV2ZWwAAAAAAAAEAAAAAAAAAAZwb2ludHMAAAAAAAQAAAAAAAAABnN0cmVhawAAAAAABA==",
        "AAAAAQAAAAAAAAAAAAAAEExlYWRlcmJvYXJkRW50cnkAAAADAAAAAAAAAAthY2hpZXZlZF9hdAAAAAAEAAAAAAAAAAZwbGF5ZXIAAAAAABMAAAAAAAAABXNjb3JlAAAAAAAABA==",
        "AAAABAAAAAAAAAAAAAAACUdhbWVFcnJvcgAAAAAAAAUAAAAAAAAAEVdhdmVBbHJlYWR5QWN0aXZlAAAAAAAAAQAAAAAAAAAMTm9BY3RpdmVXYXZlAAAAAgAAAAAAAAANTm90aGluZ1RvU2F2ZQAAAAAAAAMAAAAAAAAADVNjb3JlT3ZlcmZsb3cAAAAAAAAEAAAAAAAAAApSaXNrTG9ja2VkAAAAAAAF",
        "AAAABQAAAAAAAAAAAAAAB1dpcGVvdXQAAAAAAQAAAAd3aXBlb3V0AAAAAAMAAAAAAAAABnBsYXllcgAAAAAAEwAAAAEAAAAAAAAABWxldmVsAAAAAAAABAAAAAAAAAAAAAAAC2xvc3RfcG9pbnRzAAAAAAQAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAACldhdmVFeGl0ZWQAAAAAAAEAAAALd2F2ZV9leGl0ZWQAAAAABAAAAAAAAAAGcGxheWVyAAAAAAATAAAAAQAAAAAAAAAGcG9pbnRzAAAAAAAEAAAAAAAAAAAAAAAHcGVyZmVjdAAAAAABAAAAAAAAAAAAAAAJYmVzdF93YXZlAAAAAAAABAAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAAC1RyaWNrTGFuZGVkAAAAAAEAAAAMdHJpY2tfbGFuZGVkAAAABQAAAAAAAAAGcGxheWVyAAAAAAATAAAAAQAAAAAAAAAFbGV2ZWwAAAAAAAAEAAAAAAAAAAAAAAAGcG9pbnRzAAAAAAAEAAAAAAAAAAAAAAAKYWdncmVzc2l2ZQAAAAAAAQAAAAAAAAAAAAAABnN0cmVhawAAAAAABAAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAAC1dhdmVTdGFydGVkAAAAAAEAAAAMd2F2ZV9zdGFydGVkAAAAAgAAAAAAAAAGcGxheWVyAAAAAAATAAAAAQAAAAAAAAARZXhwaXJlc19hdF9sZWRnZXIAAAAAAAAEAAAAAAAAAAI=" ]),
      options
    )
  }
  public readonly fromJSON = {
    exit_wave: this.txFromJSON<Result<u32>>,
        paddle_in: this.txFromJSON<Result<WaveSession>>,
        perform_trick: this.txFromJSON<Result<TrickResult>>,
        get_active_wave: this.txFromJSON<Option<WaveSession>>,
        get_leaderboard: this.txFromJSON<Array<LeaderboardEntry>>,
        get_player_stats: this.txFromJSON<PlayerStats>
  }
}