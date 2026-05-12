// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Minimal mock token for local testing only
contract MockERC20 is ERC20 {
    constructor() ERC20("Mock Reward", "MRW") {
        _mint(msg.sender, 1_000_000 ether);
    }
}
