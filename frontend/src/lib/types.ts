export type Verdict = "APPROVED" | "REJECTED" | "NEEDS_HUMAN";

export type ScoreBreakdown = {
  correctness: number;
  security: number;
  code_quality: number;
  scope: number;
};

export type VerdictPayload = {
  verdict: Verdict;
  scores: ScoreBreakdown;
  total_score: number;
  reasoning: string;
  red_flags: string[];
  confidence: number;
};

export type BountySummary = {
  bounty_id: string;
  creator: string;
  repo_url: string;
  issue_url: string;
  rubric: string;
  reward_amount: string;
  deadline_ts: string;
  status: string;
  submitter: string;
  pr_url: string;
  ai_verdict: string;
  appeal_count: string;
  appeal_stake_total: string;
  last_appeal_reason: string;
  is_funded: boolean;
  reputation_contract: string;
  factory_contract: string;
  balance: string;
};

export type ReputationSnapshot = {
  reputation: string;
  totalEarned: string;
  approvedCount: string;
  rejectedCount: string;
  historyJson: string;
};
