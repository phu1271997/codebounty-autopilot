export const factoryReadMethods = {
  getBountyCount: "get_bounty_count",
  getBounty: "get_bounty",
  listOpenBounties: "list_open_bounties",
  listAllBounties: "list_all_bounties",
  getSubmitter: "get_submitter",
} as const;

export const factoryWriteMethods = {
  createBounty: "create_bounty",
} as const;

export const escrowReadMethods = {
  getStatus: "get_status",
  getSummary: "get_summary",
  getAiVerdict: "get_ai_verdict",
} as const;

export const escrowWriteMethods = {
  submitPr: "submit_pr",
  evaluate: "evaluate",
  appeal: "appeal",
  claimReward: "claim_reward",
  refundCreator: "refund_creator",
} as const;

export const reputationReadMethods = {
  getReputation: "get_reputation",
  getHistoryJson: "get_history_json",
  getApprovedCount: "get_approved_count",
  getRejectedCount: "get_rejected_count",
  getTotalEarned: "get_total_earned",
} as const;
