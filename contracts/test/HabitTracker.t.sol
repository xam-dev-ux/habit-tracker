// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {B20Constants} from "base-std/lib/B20Constants.sol";
import {IB20} from "base-std/interfaces/IB20.sol";
import {StdPrecompiles} from "base-std/StdPrecompiles.sol";

import {BaseTest} from "base-std-test/lib/BaseTest.sol";

import {HabitTracker} from "../src/HabitTracker.sol";

contract HabitTrackerTest is BaseTest {
    bytes32 internal constant STREAK_RESET_SIG = keccak256("StreakReset(address,uint256,uint256)");
    bytes32 internal constant CHECKED_IN_SIG = keccak256("CheckedIn(address,uint256,bytes32)");

    HabitTracker internal tracker;
    IB20 internal token;

    function setUp() public override {
        super.setUp();
        tracker = new HabitTracker(keccak256("habit-tracker-test"));
        token = tracker.STREAK_TOKEN();
    }

    // ============================================================
    //                         DEPLOYMENT
    // ============================================================

    function test_deploy_success_tokenDeployed() public view {
        assertTrue(address(token) != address(0));
    }

    function test_deploy_success_rolesGranted() public view {
        assertTrue(token.hasRole(B20Constants.MINT_ROLE, address(tracker)));
        assertTrue(token.hasRole(B20Constants.BURN_BLOCKED_ROLE, address(tracker)));
    }

    /// @notice Defensive assertion (not just symptom-testing via a reverted transfer): confirms
    ///         the ALWAYS_BLOCK sentinel bound at deployment denies every account directly
    ///         through the PolicyRegistry, for any address.
    function test_deploy_success_soulboundPolicyBlocksEveryone(address anyAccount) public view {
        uint64 policyId = token.policyId(B20Constants.TRANSFER_SENDER_POLICY);
        assertFalse(StdPrecompiles.POLICY_REGISTRY.isAuthorized(policyId, anyAccount));
    }

    // ============================================================
    //                          CHECK-IN
    // ============================================================

    function test_checkIn_success_firstCheckInMintsWithoutReset() public {
        vm.recordLogs();

        vm.prank(alice);
        tracker.checkIn();

        assertEq(token.balanceOf(alice), tracker.MINT_PER_DAY());
        assertEq(tracker.totalCheckIns(alice), 1);
        assertEq(_firstLogIndex(vm.getRecordedLogs(), STREAK_RESET_SIG), -1);
    }

    /// @notice A wallet's very first check-in must never emit `StreakReset`, even at a large
    ///         `block.timestamp` (lastCheckIn == 0 must short-circuit the reset branch).
    function test_checkIn_success_firstCheckInNeverResetsEvenAtHighTimestamp() public {
        vm.warp(block.timestamp + 5000 days);

        vm.recordLogs();
        vm.prank(alice);
        tracker.checkIn();

        assertEq(_firstLogIndex(vm.getRecordedLogs(), STREAK_RESET_SIG), -1);
        assertEq(token.balanceOf(alice), tracker.MINT_PER_DAY());
    }

    function test_checkIn_revert_sameDaySecondCheckIn() public {
        vm.startPrank(alice);
        tracker.checkIn();

        vm.expectRevert(HabitTracker.AlreadyCheckedInToday.selector);
        tracker.checkIn();
        vm.stopPrank();
    }

    function test_checkIn_success_nextDayMintsAgainWithoutReset() public {
        vm.startPrank(alice);
        tracker.checkIn();

        vm.warp(block.timestamp + tracker.DAY());

        vm.recordLogs();
        tracker.checkIn();
        vm.stopPrank();

        assertEq(_firstLogIndex(vm.getRecordedLogs(), STREAK_RESET_SIG), -1);
        assertEq(token.balanceOf(alice), 2 * tracker.MINT_PER_DAY());
        assertEq(tracker.totalCheckIns(alice), 2);
    }

    function test_checkIn_success_skipOneDayResetsStreak() public {
        vm.prank(alice);
        tracker.checkIn();
        uint256 lostStreak = token.balanceOf(alice);

        vm.warp(block.timestamp + 2 * tracker.DAY());

        // Defensive precondition check requested alongside the reset behavior: `burnBlocked`
        // reverts with `AccountNotBlocked` if the victim is currently authorized under
        // TRANSFER_SENDER_POLICY. Confirm alice is NOT authorized before the reset fires, so we
        // know the checkIn below cannot silently skip the burn.
        uint64 policyId = token.policyId(B20Constants.TRANSFER_SENDER_POLICY);
        assertFalse(StdPrecompiles.POLICY_REGISTRY.isAuthorized(policyId, alice));

        vm.expectEmit(true, false, false, true, address(tracker));
        emit HabitTracker.StreakReset(alice, lostStreak, 1);

        vm.prank(alice);
        tracker.checkIn();

        assertEq(token.balanceOf(alice), tracker.MINT_PER_DAY());
        assertEq(tracker.totalCheckIns(alice), 2);
    }

    function test_checkIn_revert_transferIsSoulbound() public {
        vm.prank(alice);
        tracker.checkIn();

        uint64 policyId = token.policyId(B20Constants.TRANSFER_SENDER_POLICY);

        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(IB20.PolicyForbids.selector, B20Constants.TRANSFER_SENDER_POLICY, policyId));
        token.transfer(bob, 1);
    }

    function test_checkIn_success_independentUsersHaveIndependentStreaks() public {
        vm.prank(alice);
        tracker.checkIn();

        vm.warp(block.timestamp + tracker.DAY());

        vm.prank(alice);
        tracker.checkIn();

        vm.prank(bob);
        tracker.checkIn();

        assertEq(token.balanceOf(alice), 2 * tracker.MINT_PER_DAY());
        assertEq(token.balanceOf(bob), tracker.MINT_PER_DAY());
        assertEq(tracker.totalCheckIns(alice), 2);
        assertEq(tracker.totalCheckIns(bob), 1);
    }

    /// @notice Fuzzes the number of missed days and checks the reset accounting: streak burns
    ///         to zero then remints exactly one day, and `daysMissed` reflects the gap.
    function testFuzz_checkIn_success_streakResetAccountingForAnyGap(uint256 daysWarp) public {
        daysWarp = bound(daysWarp, 2, 1000);

        vm.prank(alice);
        tracker.checkIn();
        uint256 lostStreak = token.balanceOf(alice);

        vm.warp(block.timestamp + daysWarp * tracker.DAY());

        vm.expectEmit(true, false, false, true, address(tracker));
        emit HabitTracker.StreakReset(alice, lostStreak, daysWarp - 1);

        vm.prank(alice);
        tracker.checkIn();

        assertEq(token.balanceOf(alice), tracker.MINT_PER_DAY());
    }
}
