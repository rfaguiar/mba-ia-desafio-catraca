export type ApplyGatewayDecisionInput = {
  ticketId: string;
  decision: 'approved';
  decidedAt: Date;
};

export type ApplyGatewayDecisionOutput = {
  applied: boolean;
};
