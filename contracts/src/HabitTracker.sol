// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {B20Constants} from "base-std/lib/B20Constants.sol";
import {B20FactoryLib} from "base-std/lib/B20FactoryLib.sol";
import {IB20} from "base-std/interfaces/IB20.sol";
import {IB20Factory} from "base-std/interfaces/IB20Factory.sol";
import {IPolicyRegistry} from "base-std/interfaces/IPolicyRegistry.sol";
import {StdPrecompiles} from "base-std/StdPrecompiles.sol";

/// @title HabitTracker
/// @notice Records a daily check-in streak as a soulbound B20 Asset token balance. Missing a
///         day resets the streak by seizing the holder's full balance via `burnBlocked`.
contract HabitTracker {
    /// @dev Built-in PolicyRegistry sentinel: an ALLOWLIST policy with no members and no
    ///      admin, short-circuited in `isAuthorized` before any storage read — permanent and
    ///      unconditional. Not exposed as a named constant in base-std's production `src/`;
    ///      documented as stable public API in base-std/docs/PolicyRegistry/README.md under
    ///      "Policy IDs": `ALWAYS_BLOCK = (uint64(ALLOWLIST) << 56) | 1`.
    uint64 internal constant ALWAYS_BLOCK_POLICY_ID = (uint64(uint8(IPolicyRegistry.PolicyType.ALLOWLIST)) << 56) | 1;

    IB20 public immutable STREAK_TOKEN;
    uint256 public constant DAY = 1 days;
    uint256 public constant MINT_PER_DAY = 1e6;

    mapping(address => uint256) public lastCheckIn;
    mapping(address => uint256) public totalCheckIns;

    event CheckedIn(address indexed user, uint256 newStreak, bytes32 memo);
    event StreakReset(address indexed user, uint256 lostStreak, uint256 daysMissed);

    error AlreadyCheckedInToday();

    constructor(bytes32 salt) {
        bytes memory params = B20FactoryLib.encodeAssetCreateParams("Habit Streak", "STRK", address(this), 6);

        bytes[] memory initCalls = new bytes[](3);
        initCalls[0] = B20FactoryLib.encodeGrantRole(B20Constants.MINT_ROLE, address(this));
        initCalls[1] = B20FactoryLib.encodeGrantRole(B20Constants.BURN_BLOCKED_ROLE, address(this));
        initCalls[2] = B20FactoryLib.encodeUpdatePolicy(B20Constants.TRANSFER_SENDER_POLICY, ALWAYS_BLOCK_POLICY_ID);

        address token =
            StdPrecompiles.B20_FACTORY.createB20(IB20Factory.B20Variant.ASSET, salt, params, initCalls);
        STREAK_TOKEN = IB20(token);
    }

    function checkIn() external {
        uint256 today = block.timestamp / DAY;
        uint256 last = lastCheckIn[msg.sender];
        bool hasCheckedInBefore = last != 0;
        uint256 lastDay = last / DAY;

        // `hasCheckedInBefore` disambiguates a fresh wallet's `lastDay == 0` from a genuine
        // day-0 check-in — both are indistinguishable by `lastDay` alone.
        if (hasCheckedInBefore && lastDay == today) revert AlreadyCheckedInToday();

        uint256 balance = STREAK_TOKEN.balanceOf(msg.sender);

        if (hasCheckedInBefore && lastDay < today - 1 && balance > 0) {
            uint256 missed = today - 1 - lastDay;
            STREAK_TOKEN.burnBlocked(msg.sender, balance);
            emit StreakReset(msg.sender, balance, missed);
        }

        bytes32 memo = bytes32(today);
        STREAK_TOKEN.mintWithMemo(msg.sender, MINT_PER_DAY, memo);

        lastCheckIn[msg.sender] = block.timestamp;
        totalCheckIns[msg.sender] += 1;

        emit CheckedIn(msg.sender, STREAK_TOKEN.balanceOf(msg.sender) / MINT_PER_DAY, memo);
    }

    function currentStreak(address user) external view returns (uint256) {
        return STREAK_TOKEN.balanceOf(user) / MINT_PER_DAY;
    }

    function canCheckInToday(address user) external view returns (bool) {
        return lastCheckIn[user] / DAY != block.timestamp / DAY;
    }
}
