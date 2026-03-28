// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title SecurityNFT
 * @notice ERC-5192 Minimum Soulbound NFT for security audit certificates
 * @dev Non-transferable tokens representing verified security audit results
 */
contract SecurityNFT {
    // ============ STATE ============

    string public name = "BountyGuard Security Certificate";
    string public symbol = "BGSC";
    address public bountyBoard;
    address public owner;
    uint256 private _tokenIdCounter;

    struct Certificate {
        uint256 bountyId;
        uint256 score;         // 0-100
        string grade;          // "A+", "A", "B+", etc.
        string reportCID;      // IPFS CID of the winning report
        uint256 mintedAt;
        address project;       // Project owner's wallet
    }

    // tokenId => owner
    mapping(uint256 => address) private _owners;
    // owner => token count
    mapping(address => uint256) private _balances;
    // tokenId => Certificate
    mapping(uint256 => Certificate) public certificates;
    // owner => tokenIds
    mapping(address => uint256[]) public ownerTokens;

    // ============ EVENTS ============

    // ERC-721 events
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    // ERC-5192 event
    event Locked(uint256 tokenId);

    event CertificateMinted(
        uint256 indexed tokenId,
        address indexed project,
        uint256 bountyId,
        uint256 score,
        string grade
    );

    // ============ MODIFIERS ============

    modifier onlyBountyBoard() {
        require(msg.sender == bountyBoard || msg.sender == owner, "Not authorized");
        _;
    }

    // ============ CONSTRUCTOR ============

    constructor() {
        owner = msg.sender;
    }

    function setBountyBoard(address _bountyBoard) external {
        require(msg.sender == owner, "Not owner");
        bountyBoard = _bountyBoard;
    }

    // ============ MINT ============

    /**
     * @notice Mint a soulbound security certificate
     * @param _to Project owner's address
     * @param _bountyId Associated bounty ID
     * @param _score Security score (0-100)
     * @param _grade Letter grade
     * @param _reportCID IPFS CID of the report
     */
    function mint(
        address _to,
        uint256 _bountyId,
        uint256 _score,
        string calldata _grade,
        string calldata _reportCID
    ) external onlyBountyBoard returns (uint256) {
        uint256 tokenId = _tokenIdCounter++;

        _owners[tokenId] = _to;
        _balances[_to] += 1;

        certificates[tokenId] = Certificate({
            bountyId: _bountyId,
            score: _score,
            grade: _grade,
            reportCID: _reportCID,
            mintedAt: block.timestamp,
            project: _to
        });

        ownerTokens[_to].push(tokenId);

        emit Transfer(address(0), _to, tokenId);
        emit Locked(tokenId); // ERC-5192: token is permanently locked
        emit CertificateMinted(tokenId, _to, _bountyId, _score, _grade);

        return tokenId;
    }

    // ============ ERC-5192: SOULBOUND ============

    /**
     * @notice All tokens are permanently locked (soulbound)
     * @return true always — tokens cannot be transferred
     */
    function locked(uint256 tokenId) external view returns (bool) {
        require(_owners[tokenId] != address(0), "Token does not exist");
        return true; // Always locked — soulbound
    }

    // ============ ERC-721 READ (no transfer) ============

    function balanceOf(address _owner) external view returns (uint256) {
        return _balances[_owner];
    }

    function ownerOf(uint256 tokenId) external view returns (address) {
        address tokenOwner = _owners[tokenId];
        require(tokenOwner != address(0), "Token does not exist");
        return tokenOwner;
    }

    function totalSupply() external view returns (uint256) {
        return _tokenIdCounter;
    }

    function getOwnerTokens(address _owner) external view returns (uint256[] memory) {
        return ownerTokens[_owner];
    }

    function getCertificate(uint256 tokenId) external view returns (Certificate memory) {
        require(_owners[tokenId] != address(0), "Token does not exist");
        return certificates[tokenId];
    }

    // ============ ERC-165 ============

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return
            interfaceId == 0x80ac58cd || // ERC-721
            interfaceId == 0xb45a3c0e || // ERC-5192
            interfaceId == 0x01ffc9a7;   // ERC-165
    }

    // ============ BLOCK ALL TRANSFERS ============
    // Soulbound tokens cannot be transferred

    function transferFrom(address, address, uint256) external pure {
        revert("Soulbound: transfer not allowed");
    }

    function safeTransferFrom(address, address, uint256) external pure {
        revert("Soulbound: transfer not allowed");
    }

    function safeTransferFrom(address, address, uint256, bytes calldata) external pure {
        revert("Soulbound: transfer not allowed");
    }

    function approve(address, uint256) external pure {
        revert("Soulbound: approval not allowed");
    }

    function setApprovalForAll(address, bool) external pure {
        revert("Soulbound: approval not allowed");
    }

    function getApproved(uint256) external pure returns (address) {
        return address(0);
    }

    function isApprovedForAll(address, address) external pure returns (bool) {
        return false;
    }
}
