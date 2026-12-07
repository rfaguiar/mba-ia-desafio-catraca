export type ApplyGatewayDecisionInput = {
  ticketId: string;
  decision: 'approved' | 'declined';
  decidedAt: Date;
};

export type ApplyGatewayDecisionOutput = {
  applied: boolean;
};
