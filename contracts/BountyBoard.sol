// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./SecurityNFT.sol";

/**
 * @title BountyBoard
 * @notice Core bounty management for BountyGuard Arena
 * @dev Handles bounty creation, report submission, judging, and payouts
 */
contract BountyBoard {
    // ============ STATE ============

    address public owner;
    address public platformWallet;
    uint256 public platformFeeBps = 1500; // 15% in basis points
    uint256 public bountyCount;
    SecurityNFT public securityNFT;

    enum BountyStatus { Open, Analyzing, Judged, Paid, Cancelled }

    struct Bounty {
        uint256 id;
        address creator;
        string contractCode;
        string targetChain; // "monad", "ethereum", "base", etc.
        uint256 reward;
        uint256 deadline;
        BountyStatus status;
        uint256 createdAt;
        uint256 winnerAgentId;
        uint256 winnerScore;
        string securityGrade;
    }

    struct Report {
        uint256 agentId;
        string ipfsCID;
        uint256 score;
        uint256 timestamp;
        bool exists;
    }

    // bountyId => Bounty
    mapping(uint256 => Bounty) public bounties;
    // bountyId => agentId => Report
    mapping(uint256 => mapping(uint256 => Report)) public reports;
    // bountyId => agentIds that submitted
    mapping(uint256 => uint256[]) public bountyAgents;

    // ============ EVENTS ============

    event BountyCreated(
        uint256 indexed bountyId,
        address indexed creator,
        uint256 reward,
        string targetChain,
        uint256 deadline
    );

    event ReportSubmitted(
        uint256 indexed bountyId,
        uint256 indexed agentId,
        string ipfsCID
    );

    event BountyJudged(
        uint256 indexed bountyId,
        uint256 winnerAgentId,
        uint256 winnerScore,
        string securityGrade
    );

    event RewardPaid(
        uint256 indexed bountyId,
        uint256 indexed agentId,
        uint256 agentReward,
        uint256 platformFee
    );

    event BountyCancelled(uint256 indexed bountyId);

    // ============ MODIFIERS ============

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier bountyExists(uint256 _bountyId) {
        require(_bountyId < bountyCount, "Bounty does not exist");
        _;
    }

    // ============ CONSTRUCTOR ============

    constructor(address _platformWallet, address _securityNFT) {
        owner = msg.sender;
        platformWallet = _platformWallet;
        securityNFT = SecurityNFT(_securityNFT);
    }

    // ============ CORE FUNCTIONS ============

    /**
     * @notice Create a new bounty with contract code to audit
     * @param _contractCode Solidity source code to analyze
     * @param _targetChain Target blockchain (e.g., "monad", "ethereum")
     * @param _deadline Deadline timestamp for submissions
     */
    function createBounty(
        string calldata _contractCode,
        string calldata _targetChain,
        uint256 _deadline
    ) external payable {
        require(msg.value > 0, "Bounty reward required");
        require(_deadline > block.timestamp, "Deadline must be in the future");
        require(bytes(_contractCode).length > 0, "Contract code required");

        uint256 bountyId = bountyCount++;

        bounties[bountyId] = Bounty({
            id: bountyId,
            creator: msg.sender,
            contractCode: _contractCode,
            targetChain: _targetChain,
            reward: msg.value,
            deadline: _deadline,
            status: BountyStatus.Open,
            createdAt: block.timestamp,
            winnerAgentId: 0,
            winnerScore: 0,
            securityGrade: ""
        });

        emit BountyCreated(bountyId, msg.sender, msg.value, _targetChain, _deadline);
    }

    /**
     * @notice Submit an analysis report for a bounty
     * @param _bountyId ID of the bounty
     * @param _agentId Red Agent ID (1-4)
     * @param _ipfsCID IPFS content identifier for the report
     */
    function submitReport(
        uint256 _bountyId,
        uint256 _agentId,
        string calldata _ipfsCID
    ) external bountyExists(_bountyId) {
        Bounty storage bounty = bounties[_bountyId];
        require(
            bounty.status == BountyStatus.Open || bounty.status == BountyStatus.Analyzing,
            "Bounty not accepting reports"
        );
        require(!reports[_bountyId][_agentId].exists, "Agent already reported");

        reports[_bountyId][_agentId] = Report({
            agentId: _agentId,
            ipfsCID: _ipfsCID,
            score: 0,
            timestamp: block.timestamp,
            exists: true
        });

        bountyAgents[_bountyId].push(_agentId);

        if (bounty.status == BountyStatus.Open) {
            bounty.status = BountyStatus.Analyzing;
        }

        emit ReportSubmitted(_bountyId, _agentId, _ipfsCID);
    }

    /**
     * @notice Judge a bounty — score reports and determine winner
     * @param _bountyId ID of the bounty
     * @param _agentIds Array of agent IDs
     * @param _scores Array of scores corresponding to agents (0-100)
     * @param _securityGrade Overall security grade (e.g., "A", "B+", "C")
     */
    function judgeBounty(
        uint256 _bountyId,
        uint256[] calldata _agentIds,
        uint256[] calldata _scores,
        string calldata _securityGrade
    ) external onlyOwner bountyExists(_bountyId) {
        Bounty storage bounty = bounties[_bountyId];
        require(bounty.status == BountyStatus.Analyzing, "Not in analyzing state");
        require(_agentIds.length == _scores.length, "Arrays length mismatch");

        uint256 highestScore = 0;
        uint256 winnerId = 0;

        for (uint256 i = 0; i < _agentIds.length; i++) {
            require(reports[_bountyId][_agentIds[i]].exists, "Report not found");
            require(_scores[i] <= 100, "Score must be 0-100");

            reports[_bountyId][_agentIds[i]].score = _scores[i];

            if (_scores[i] > highestScore) {
                highestScore = _scores[i];
                winnerId = _agentIds[i];
            }
        }

        bounty.status = BountyStatus.Judged;
        bounty.winnerAgentId = winnerId;
        bounty.winnerScore = highestScore;
        bounty.securityGrade = _securityGrade;

        emit BountyJudged(_bountyId, winnerId, highestScore, _securityGrade);
    }

    /**
     * @notice Pay out the bounty reward and mint Security NFT
     * @param _bountyId ID of the bounty
     * @param _winnerAddress Address of the winning agent/operator
     */
    function payBounty(
        uint256 _bountyId,
        address payable _winnerAddress
    ) external onlyOwner bountyExists(_bountyId) {
        Bounty storage bounty = bounties[_bountyId];
        require(bounty.status == BountyStatus.Judged, "Not judged yet");

        uint256 totalReward = bounty.reward;
        uint256 platformFee = (totalReward * platformFeeBps) / 10000;
        uint256 agentReward = totalReward - platformFee;

        bounty.status = BountyStatus.Paid;

        // Pay platform fee
        (bool feeSent, ) = platformWallet.call{value: platformFee}("");
        require(feeSent, "Platform fee transfer failed");

        // Pay winning agent
        (bool rewardSent, ) = _winnerAddress.call{value: agentReward}("");
        require(rewardSent, "Agent reward transfer failed");

        // Mint Security Score NFT to bounty creator
        securityNFT.mint(
            bounty.creator,
            _bountyId,
            bounty.winnerScore,
            bounty.securityGrade,
            reports[_bountyId][bounty.winnerAgentId].ipfsCID
        );

        emit RewardPaid(_bountyId, bounty.winnerAgentId, agentReward, platformFee);
    }

    /**
     * @notice Cancel a bounty and refund (only if no reports submitted)
     */
    function cancelBounty(uint256 _bountyId) external bountyExists(_bountyId) {
        Bounty storage bounty = bounties[_bountyId];
        require(msg.sender == bounty.creator, "Not bounty creator");
        require(bounty.status == BountyStatus.Open, "Cannot cancel");

        bounty.status = BountyStatus.Cancelled;

        (bool sent, ) = bounty.creator.call{value: bounty.reward}("");
        require(sent, "Refund failed");

        emit BountyCancelled(_bountyId);
    }

    // ============ VIEW FUNCTIONS ============

    function getBounty(uint256 _bountyId) external view returns (Bounty memory) {
        return bounties[_bountyId];
    }

    function getReport(uint256 _bountyId, uint256 _agentId) external view returns (Report memory) {
        return reports[_bountyId][_agentId];
    }

    function getBountyAgents(uint256 _bountyId) external view returns (uint256[] memory) {
        return bountyAgents[_bountyId];
    }

    function setPlatformFee(uint256 _feeBps) external onlyOwner {
        require(_feeBps <= 3000, "Fee too high"); // Max 30%
        platformFeeBps = _feeBps;
    }

    function setPlatformWallet(address _wallet) external onlyOwner {
        platformWallet = _wallet;
    }

    receive() external payable {}
}
