/* Basketball GM Career Earnings uses full signed contract values, not just payments. */
(() => {
  'use strict';
  const numeric = value => value == null || value === '' || typeof value === 'boolean'
    ? null : Number.isFinite(Number(value)) ? Number(value) : null;
  function bySeason(player, leagueYear) {
    const result = new Map();
    if (!Number.isInteger(leagueYear)) return result;
    const add = (year, amount, accumulate) => {
      const previous = accumulate ? result.get(year) || 0 : 0;
      result.set(year, previous + amount * 1000);
    };
    if (Array.isArray(player?.contracts) && player.contracts.length) {
      for (const contract of player.contracts) {
        const start = numeric(contract?.start);
        if (!Number.isInteger(start) || !Array.isArray(contract.amounts)) continue;
        // Credit the entire signed contract in its first effective season.
        // A signed deal beginning next year already counts in the latest file.
        const year = Math.min(start, leagueYear);
        for (const raw of contract.amounts) {
          const amount = numeric(raw);
          if (amount !== null && amount >= 0) add(year, amount, true);
        }
      }
      return result;
    }
    // Legacy files lack embedded signed-contract histories. Use their
    // recorded annual salary rows without inventing contract terms.
    for (const row of Array.isArray(player?.salaries) ? player.salaries : []) {
      const year = numeric(row?.season), amount = numeric(row?.amount);
      if (Number.isInteger(year) && year <= leagueYear && amount !== null && amount >= 0)
        add(year, amount, false);
    }
    return result;
  }
  function total(player, leagueYear) {
    const years = bySeason(player, leagueYear);
    return years.size ? Array.from(years.values()).reduce((sum, value) => sum + value, 0) : null;
  }
  window.DBLCareerEarnings = Object.freeze({bySeason,total});
})();
