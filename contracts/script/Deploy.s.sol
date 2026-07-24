// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {Script, console} from "forge-std/Script.sol";
import {HabitTracker} from "../src/HabitTracker.sol";

contract Deploy is Script {
    // Hardcoded to match the speedrun keystore. Never read msg.sender pre-broadcast.
    address constant DEPLOYER = 0x8F058fE6b568D97f85d517Ac441b52B95722fDDe;

    function run() external returns (HabitTracker tracker) {
        bytes32 salt = keccak256(abi.encode("habit-tracker-v1", block.chainid));

        vm.startBroadcast();
        tracker = new HabitTracker(salt);
        vm.stopBroadcast();

        console.log("HabitTracker deployed at:", address(tracker));
        console.log("STREAK_TOKEN at:", address(tracker.STREAK_TOKEN()));
        console.log("Deployer (keystore):", DEPLOYER);
    }
}
