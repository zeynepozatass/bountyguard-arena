// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title AgentStaking
 * @notice Stake mechanism for Red Agents — skin in the game
 * @dev Agents must stake MON before submitting reports. Slashing for low quality.
 */
contract AgentStaking {
    address public owner;
    address public bountyBoard;
    uint256 public minimumStake = 0.1 ether; // 0.1 MON
    uint256 public slashPercentBps = 2500;   // 25% slash for bad reports

    struct AgentStake {
        uint256 amount;
        uint256 bountyId;
        bool active;
        bool slashed;
    }

    // agent address => bountyId => stake
    mapping(address => mapping(uint256 => AgentStake)) public stakes;
    // agent address => total reputation score
    mapping(address => uint256) public reputation;
    // agent address => total earnings
    mapping(address => uint256) public totalEarnings;
    // agent address => total audits completed
    mapping(address => uint256) public auditCount;

    // ============ EVENTS ============

    event Staked(address indexed agent, uint256 indexed bountyId, uint256 amount);
    event StakeReturned(address indexed agent, uint256 indexed bountyId, uint256 amount);
    event Slashed(address indexed agent, uint256 indexed bountyId, uint256 slashedAmount);
    event ReputationUpdated(address indexed agent, uint256 newReputation);

    // ============ MODIFIERS ============

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    // ============ CONSTRUCTOR ============

    constructor() {
        owner = msg.sender;
    }

    function setBountyBoard(address _bountyBoard) external onlyOwner {
        bountyBoard = _bountyBoard;
    }

    // ============ STAKING ============

    /**
     * @notice Agent stakes MON to participate in a bounty analysis
     * @param _bountyId The bounty ID to stake for
     */
    function stake(uint256 _bountyId) external payable {
        require(msg.value >= minimumStake, "Below minimum stake");
        require(!stakes[msg.sender][_bountyId].active, "Already staked");

        stakes[msg.sender][_bountyId] = AgentStake({
            amount: msg.value,
            bountyId: _bountyId,
            active: true,
            slashed: false
        });

        emit Staked(msg.sender, _bountyId, msg.value);
    }

    /**
     * @notice Return stake to agent (good report)
     * @param _agent Agent address
     * @param _bountyId Bounty ID
     * @param _score Agent's score (affects reputation)
     */
    function returnStake(
        address payable _agent,
        uint256 _bountyId,
        uint256 _score
    ) external onlyOwner {
        AgentStake storage agentStake = stakes[_agent][_bountyId];
        require(agentStake.active, "No active stake");
        require(!agentStake.slashed, "Already slashed");

        agentStake.active = false;
        uint256 amount = agentStake.amount;

        // Update reputation
        reputation[_agent] += _score;
        auditCount[_agent] += 1;

        (bool sent, ) = _agent.call{value: amount}("");
        require(sent, "Stake return failed");

        emit StakeReturned(_agent, _bountyId, amount);
        emit ReputationUpdated(_agent, reputation[_agent]);
    }

    /**
     * @notice Slash agent's stake (poor quality report)
     * @param _agent Agent address
     * @param _bountyId Bounty ID
     */
    function slashStake(
        address _agent,
        uint256 _bountyId
    ) external onlyOwner {
        AgentStake storage agentStake = stakes[_agent][_bountyId];
        require(agentStake.active, "No active stake");
        require(!agentStake.slashed, "Already slashed");

        agentStake.slashed = true;
        agentStake.active = false;

        uint256 slashAmount = (agentStake.amount * slashPercentBps) / 10000;
        uint256 returnAmount = agentStake.amount - slashAmount;

        // Return remaining to agent
        if (returnAmount > 0) {
            (bool sent, ) = _agent.call{value: returnAmount}("");
            require(sent, "Partial return failed");
        }

        // Slash amount stays in contract (goes to platform)
        auditCount[_agent] += 1;

        emit Slashed(_agent, _bountyId, slashAmount);
    }

    // ============ VIEW ============

    function getAgentStats(address _agent) external view returns (
        uint256 rep,
        uint256 earnings,
        uint256 audits
    ) {
        return (reputation[_agent], totalEarnings[_agent], auditCount[_agent]);
    }

    function getStake(address _agent, uint256 _bountyId) external view returns (AgentStake memory) {
        return stakes[_agent][_bountyId];
    }

    function setMinimumStake(uint256 _min) external onlyOwner {
        minimumStake = _min;
    }

    function setSlashPercent(uint256 _bps) external onlyOwner {
        require(_bps <= 10000, "Cannot slash more than 100%");
        slashPercentBps = _bps;
    }

    // Withdraw slashed funds to platform
    function withdrawSlashed(address payable _to) external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds");
        (bool sent, ) = _to.call{value: balance}("");
        require(sent, "Withdraw failed");
    }

    receive() external payable {}
}
