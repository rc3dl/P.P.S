export function buildPublishedResults(proposals, options, tallies) {
  const optionsByProposal = new Map();
  for (const option of options || []) {
    if (!optionsByProposal.has(option.proposal_id)) optionsByProposal.set(option.proposal_id, []);
    optionsByProposal.get(option.proposal_id).push(option);
  }

  const votesByOption = new Map();
  for (const tally of tallies || []) {
    const count = Number(tally.vote_count ?? 0);
    votesByOption.set(tally.option_id, Number.isFinite(count) && count > 0 ? count : 0);
  }

  return (proposals || []).map((proposal) => {
    const proposalOptions = (optionsByProposal.get(proposal.id) || []).map((option) => ({
      ...option,
      votes: votesByOption.get(option.id) || 0,
    }));
    return {
      ...proposal,
      options: proposalOptions,
      totalVotes: proposalOptions.reduce((total, option) => total + option.votes, 0),
    };
  });
}
