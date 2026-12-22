(() => {
  'use strict';
  if (window.DBLCardMarket) return;

  // Fictional nominal dollars for the current DBL season — NOT prices for
  // old 1968 cards as traded by collectors in the 2020s. Five-card Topps
  // packs sold for a nickel in 1968, so ordinary singles should be worth
  // pennies rather than dollars. No inflation adjustment, appraisals,
  // payments, or trades. Pull odds still determine relative scarcity.
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const num = v => v === null || v === undefined || v === '' ||
    !Number.isFinite(Number(v)) ? null : Number(v);
  const yr = v => Number.isInteger(num(v)) ? num(v) : null;

  // User-defined fictional player-card price boosts are independent of
  // collection ownership, pack odds, and the league file. Keep the original
  // browser-local record, but include its validated rules in portable backups.
  const PLAYER_MULTIPLIERS_KEY = 'dbl-card-player-value-multipliers:v1';
  const MAX_PLAYER_MULTIPLIER = 1000;
  const MAX_OVERRIDES = 5000;
  const parsePid = raw => {
    const str = String(raw ?? '').trim();
    if (!/^\d+$/.test(str)) return null;
    const pid = Number(str);
    return Number.isSafeInteger(pid) && pid >= 0 ? pid : null;
  };
  const parseMultiplier = raw => {
    const str = String(raw ?? '').trim();
    if (!/^\d+(?:\.\d{1,3})?$/.test(str)) return null;
    const multiplier = Number(str);
    return Number.isFinite(multiplier) && multiplier >= 1 &&
      multiplier <= MAX_PLAYER_MULTIPLIER ? multiplier : null;
  };
  function readPlayerMultipliers() {
    const parsed = new Map();
    try {
      const raw = window.localStorage?.getItem(PLAYER_MULTIPLIERS_KEY);
      if (!raw) return parsed;
      const saved = JSON.parse(raw);
      if (saved?.version !== 1 || !Array.isArray(saved.items)) return parsed;
      for (const entry of saved.items.slice(0, MAX_OVERRIDES)) {
        const pid = parsePid(entry?.pid);
        const multiplier = parseMultiplier(entry?.multiplier);
        if (pid !== null && multiplier !== null && multiplier > 1)
          parsed.set(pid, multiplier);
      }
    } catch (error) {
      console.warn('Could not restore player card value multipliers.', error);
    }
    return parsed;
  }
  let playerMultipliers = readPlayerMultipliers();
  function playerMultiplier(pid) {
    const key = parsePid(pid);
    return key === null ? 1 : playerMultipliers.get(key) || 1;
  }
  function listPlayerMultipliers() {
    return [...playerMultipliers].sort(([a],[b]) => a - b)
      .map(([pid, multiplier]) => Object.freeze({pid, multiplier}));
  }
  // Shared validation for My Collection and Saved Links imports. Every row
  // must be valid before any local setting or collection is modified.
  function validatePlayerMultipliers(rows) {
    if (!Array.isArray(rows) || rows.length > MAX_OVERRIDES)
      throw Error('The backup contains an invalid player value multiplier list.');
    const seen = new Set(), valid = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row))
        throw Error('The backup contains an invalid player value multiplier.');
      const pid = parsePid(row.pid), multiplier = parseMultiplier(row.multiplier);
      if (pid === null || multiplier === null || seen.has(pid))
        throw Error('The backup contains an invalid or duplicate player value multiplier.');
      seen.add(pid);
      // 1× is the default, not a request to delete another device's rule.
      if (multiplier > 1) valid.push({pid,multiplier});
    }
    return valid;
  }
  function planPlayerMultiplierMerge(rows) {
    const valid = validatePlayerMultipliers(rows);
    const next = new Map(playerMultipliers);
    let added = 0, updated = 0;
    for (const {pid,multiplier} of valid) {
      const previous = next.get(pid);
      if (previous === undefined) added++;
      else if (previous !== multiplier) updated++;
      next.set(pid,multiplier);
    }
    if (next.size > MAX_OVERRIDES)
      throw Error('The combined player value multiplier list exceeds the limit.');
    return {next, added, updated, total:next.size, changed:added+updated>0};
  }
  function previewPlayerMultiplierMerge(rows) {
    const {added,updated,total,changed} = planPlayerMultiplierMerge(rows);
    return {added,updated,total,changed};
  }
  function mergePlayerMultipliers(rows) {
    const plan = planPlayerMultiplierMerge(rows);
    if (!plan.changed) return {ok:true,added:0,updated:0,
      total:plan.total,changed:false};
    if (!savePlayerMultipliers(plan.next))
      return {ok:false,error:'Could not save imported player value multipliers.'};
    return {ok:true,added:plan.added,updated:plan.updated,
      total:plan.total,changed:true};
  }
  function savePlayerMultipliers(next) {
    const items = [...next].map(([pid, multiplier]) => ({pid, multiplier}));
    try {
      window.localStorage.setItem(PLAYER_MULTIPLIERS_KEY,
        JSON.stringify({version:1, items}));
    } catch (error) {
      console.warn('Could not save player card value multipliers.', error);
      return false;
    }
    playerMultipliers = next;
    if (typeof window.dispatchEvent === 'function' &&
        typeof window.Event === 'function')
      window.dispatchEvent(new window.Event('dbl:card-values-changed'));
    return true;
  }
  function setPlayerMultiplier(rawPid, rawMultiplier) {
    const pid = parsePid(rawPid);
    const multiplier = parseMultiplier(rawMultiplier);
    if (pid === null || multiplier === null)
      return {ok:false, error:'Enter a nonnegative integer PID and a multiplier from 1 to 1000 (up to 3 decimal places).'};
    const next = new Map(playerMultipliers);
    if (multiplier === 1) next.delete(pid);
    else next.set(pid, multiplier);
    if (next.size > MAX_OVERRIDES)
      return {ok:false, error:'The player multiplier list is full.'};
    if (!savePlayerMultipliers(next))
      return {ok:false, error:'Could not save the multiplier in this browser. No changes were applied.'};
    return {ok:true, pid, multiplier, removed:multiplier === 1};
  }
  // Atomically edit an existing rule, including changing its PID. A failed
  // write or a duplicate target PID must leave BOTH original rules intact.
  function updatePlayerMultiplier(rawPreviousPid, rawPid, rawMultiplier) {
    const previousPid = parsePid(rawPreviousPid);
    const pid = parsePid(rawPid);
    const multiplier = parseMultiplier(rawMultiplier);
    if (previousPid === null || pid === null || multiplier === null)
      return {ok:false, error:'Enter a nonnegative integer PID and a multiplier from 1 to 1000 (up to 3 decimal places).'};
    if (!playerMultipliers.has(previousPid))
      return {ok:false, error:'That saved multiplier no longer exists. Please choose Edit again.'};
    if (pid !== previousPid && multiplier > 1 && playerMultipliers.has(pid))
      return {ok:false, error:'That PID already has a saved multiplier. Edit its existing row instead.'};
    const next = new Map(playerMultipliers);
    next.delete(previousPid);
    if (multiplier > 1) next.set(pid, multiplier);
    if (!savePlayerMultipliers(next))
      return {ok:false, error:'Could not save the edit in this browser. The original multiplier was kept.'};
    return {ok:true, pid, previousPid, multiplier,
      removed:multiplier === 1};
  }
  function removePlayerMultiplier(rawPid) {
    const pid = parsePid(rawPid);
    if (pid === null) return {ok:false, error:'Invalid PID.'};
    if (!playerMultipliers.has(pid)) return {ok:true, pid, removed:false};
    const next = new Map(playerMultipliers);
    next.delete(pid);
    if (!savePlayerMultipliers(next))
      return {ok:false, error:'Could not save the removal. The original multiplier was kept.'};
    return {ok:true, pid, removed:true};
  }
  window.addEventListener?.('storage', event => {
    if (event.key !== PLAYER_MULTIPLIERS_KEY) return;
    playerMultipliers = readPlayerMultipliers();
    if (typeof window.dispatchEvent === 'function' &&
        typeof window.Event === 'function')
      window.dispatchEvent(new window.Event('dbl:card-values-changed'));
  });
  function boostedPrice(card, base) {
    // Neither historical team inserts nor uniform issues represent a PID.
    // Experimental Background Test cards have no base market price; those
    // remain unpriced rather than gaining an invented valuation.
    if (!card || card.type === 'team-season' || (card.type === 'topps-uniform' || card.type === 'topps-1969-uniform') ||
        !(base > 0) || !Number.isFinite(base)) return base;
    const factor = playerMultiplier(card.pid);
    return factor === 1 ? base : Math.round((base * factor + Number.EPSILON) * 100) / 100;
  }
  const MULT = Object.freeze({
    common: 1,
    // Scarcity is deliberately sublinear: a 0.03% pull is substantially
    // dearer than Base, but not priced like a modern graded auction trophy.
    crome: Math.pow(87.5 / 10, .55),
    refractor: Math.pow(87.5 / 2, .55),
    'black-label': Math.pow(87.5 / .5, .55),
    'mythic-aether': Math.pow(87.5 / (.1 / 3), .53),
    'mythic-eclipse': Math.pow(87.5 / (.1 / 3), .53),
    'mythic-aurora': Math.pow(87.5 / (.1 / 3), .53),
    'team-season': Math.pow(87.5 / 3, .52),
    // Topps player editions are readily available in Topps-only packs.
    // Uniforms account for roughly one in five Topps slots.
    'topps-1968': 1.2,
    'topps-1969': 1.2,
    'topps-1968-uniform': 1.2 * Math.pow(1 / .20, .52),
    'topps-1969-uniform': 1.2 * Math.pow(1 / .20, .52),
    'underground-1968': 1.2,
    'underground-headliner': 1.2 * Math.pow(1 / .20, .52),
    'underground-nickname': 1.2 * Math.pow(1 / .05, .52)
  });

  function profile(player, throughYear) {
    const pid = yr(player?.pid);
    if (pid === null || pid < 0) return null;
    const ratings = (Array.isArray(player.ratings) ? player.ratings : [])
      .filter(r => (yr(r?.season) ?? Infinity) <= throughYear &&
        num(r?.ovr) !== null)
      .sort((a, b) => yr(a.season) - yr(b.season));
    const firstOvr = num(ratings[0]?.ovr);
    const peakOvr = ratings.reduce((max, r) => Math.max(max, num(r.ovr) ?? 0), 0);
    const byYear = new Map();
    for (const s of Array.isArray(player.stats) ? player.stats : []) {
      const year = yr(s?.season);
      if (year === null || year > throughYear || s?.playoffs ||
          (num(s.gp) ?? 0) <= 0) continue;
      if (!byYear.has(year)) byYear.set(year, []);
      byYear.get(year).push(s);
    }
    let gp = 0, pts = 0, ws = 0, recentPoints = 0, recentGames = 0, currentGames = 0, currentProduction = 0;
    for (const [year, rows] of byYear) {
      // A ZenGM "TOT" line may repeat all team stats in a traded season.
      const teamRows = rows.filter(r => (yr(r.tid) ?? -1) >= 0);
      for (const s of teamRows.length ? teamRows : rows) {
        const games = Math.max(0, num(s.gp) ?? 0);
        const points = Math.max(0, num(s.pts) ?? 0);
        if (year === throughYear) {
          currentGames += games;
          currentProduction += points + .7 * (num(s.trb) ?? ((num(s.orb) ?? 0)+(num(s.drb) ?? 0))) + .8 * (num(s.ast) ?? 0);
        }
        gp += games;
        pts += points;
        ws += num(s.ws) ?? ((num(s.ows) ?? 0) + (num(s.dws) ?? 0));
        if (year >= throughYear - 1) { recentPoints += points; recentGames += games; }
      }
    }
    const honors = {mvp: 0, allstar: 0, allleague: 0, champion: 0, roy: 0};
    for (const award of Array.isArray(player.awards) ? player.awards : []) {
      const year = yr(award?.season ?? award?.year);
      if (year === null || year > throughYear) continue;
      const name = String(award.type || '').toLowerCase();
      if (/(?:finals\s*mvp|most valuable|\bmvp\b)/.test(name)) honors.mvp++;
      else if (/all.star/.test(name)) honors.allstar++;
      else if (/(?:all.league|all.nba|all.dbl)/.test(name)) honors.allleague++;
      else if (/(?:champion|title winner)/.test(name)) honors.champion++;
      else if (/(?:rookie of the year|rookie of year|\broy\b)/.test(name)) honors.roy++;
    }
    const latest = ratings[ratings.length-1], previous = ratings.filter(r=>yr(r.season)<yr(latest?.season)).pop();
    return {pid, firstOvr, peakOvr, currentOvr:num(latest?.ovr), potential:num(latest?.pot), progression:previous ? (num(latest?.ovr)??0)-(num(previous.ovr)??0) : 0, currentGames, currentProduction:currentGames?currentProduction/currentGames:0, gp, ppg: gp ? pts / gp : 0,
      ws, recentPpg: recentGames ? recentPoints / recentGames : 0, ...honors};
  }

  // asOfYear is the loaded league-file season, not the real-world calendar.
  // Stats, ratings and awards passed in profile() stop at this season.
  function value(card, asOfYear, player, seasonTeam) {
    const multiple = MULT[card?.rarity];
    if (!multiple) return 0;
    const issueYear = yr(card.era) ?? (card.series === 1 ? 1968 : asOfYear);
    const elapsed = Math.max(0, (yr(asOfYear) ?? issueYear) - issueYear);
    // Gentle period-era aging, never modern collectible speculation.
    const vintage = 1 + Math.min(.35, Math.log1p(elapsed) * .08) * (card.series === 0 && card.type !== 'team-season' ? .25 : 1);
    if (card.type === 'team-season' || (card.type === 'topps-uniform' || card.type === 'topps-1969-uniform')) {
      const team = seasonTeam || card;
      const won = num(team.won), lost = num(team.lost);
      const gp = won !== null && lost !== null ? won + lost +
        Math.max(0, num(team.tied) ?? 0) : 0;
      const strength = clamp(.8 + ((gp ? won / gp : .5) - .35) * 1.75, .65, 2);
      const playoff = 1 + .12 * clamp(num(team.playoffRoundsWon) ?? 0, 0, 6);
      // Team finish and collectible edition are separate dimensions.
      // Every historical season has Base; qualifying playoff/finalist/
      // champion seasons have increasingly scarce Bronze/Silver/Gold.
      // Former bronze-looking champion cards now price as Base without
      // losing their original championship achievement multiplier.
      const title = team.finishKind === 'champion' ? 1.12 :
        team.finishKind === 'finalist' ? 1.55 : 1;
      const editionValue = card.type !== 'team-season' ? 1 :
        ({base:1,bronze:1.65,silver:2.65,gold:4.3})[card.teamVariant || 'base'] || 1;
      // Preserve the small period-era starter and Topps Uniform price.
      const starter = (card.type === 'topps-uniform' || card.type === 'topps-1969-uniform') ? .05 : .03;
      return Math.round(clamp(starter * multiple * strength * playoff *
        title * editionValue * vintage, .01, 250) * 100) / 100;
    }
    // Without a league file, older saved card stats provide a useful fallback.
    const peak = player?.peakOvr || num(card.peak) || num(card.ovr) || 45;
    const ppg = player?.ppg ?? num(card.ppg) ?? 0;
    const ws = player?.ws ?? num(card.ws) ?? 0;
    const gp = player?.gp ?? num(card.gp) ?? 0;
    const recentBonus = .22 * clamp((player?.currentProduction || 0)/20,0,2) * Math.min(1,(player?.currentGames||0)/20);
    const star =
      .75 + recentBonus +
      .95 * Math.pow(clamp((peak - 48) / 24, 0, 2.5), 1.65) +
      .60 * clamp(ppg / 20, 0, 2) +
      .60 * clamp(ws / 55, 0, 3) +
      .28 * clamp(gp / 500, 0, 2) +
      (player?.mvp || 0) * .9 +
      (player?.allstar || 0) * .18 +
      (player?.allleague || 0) * .28 +
      (player?.champion || 0) * .38 +
      (player?.roy || 0) * .30 +
      .12 * clamp((player?.recentPpg || 0) / 20, 0, 1.5);
    let rookiePremium = 1;
    if (card.rookie === true) {
      // Every rookie has an initial 25% premium. Later, proven careers
      // compound that premium; ordinary careers don't get a free windfall.
      const breakout = player ? Math.max(0, player.peakOvr -
        (player.firstOvr ?? player.peakOvr)) / 25 : 0;
      const legacy = player ? (Math.max(0, player.ws) / 55 +
        player.mvp * .65 + player.allstar * .12 + player.allleague * .15) : 0;
      rookiePremium = 1.40 + Math.min(2.4, breakout * .75 + legacy * .45) *
        Math.min(1, elapsed / 3);
    }
    const draftPick = num(card.draftPick);
    const draftHype = card.rookie === true && elapsed === 0 &&
      draftPick !== null && draftPick >= 1 && draftPick <= 15
      ? 1 + (16 - draftPick) * .018 : 1;
    const prospect = card.rookie === true && elapsed === 0 ? 1 + .12 * clamp(((player?.potential ?? 50)-50)/20,0,1.5) + .12 * clamp((player?.progression ?? 0)/20,0,1.5) : 1;
    const population = num(player?.marketPopulation);
    const marketSize = population !== null && population > 0 ? 1 + clamp(Math.log(population/2000000)*.035,-.07,.07) : 1;
    // A strong 1968 rookie's contemporary Topps card is more desirable
    // than an ordinary base card. Only the top 10 by 1968 rookie OVR
    // receive this extra distinction (rank 1-3 get a slightly higher boost).
    // Rank comes from the actual 1968 class, not later career performance.
    const rookieRank = num(card.rookieRank);
    const rookieStanding = (card.type === 'topps-player' || card.type === 'topps-1969-player') &&
      card.rookie === true && Number.isInteger(rookieRank) &&
      rookieRank >= 1 && rookieRank <= 10
      ? (card.type === 'topps-player' ? (rookieRank <= 3 ? 2.15 : 1.9) : (rookieRank <= 3 ? 1.20 : 1.10)) : 1;
    // Start ordinary cards at a few cents, then reflect rookie prominence,
    // achievements and scarcity without changing any pack probabilities.
    const heritagePriceScale = card.series === 0 ? .40 : 1;
    const base = Math.round(clamp(.04 * heritagePriceScale * star * multiple * vintage *
      rookiePremium * draftHype * rookieStanding * prospect * marketSize, .01, 250) * 100) / 100;
    // A signed physical copy keeps its exact original card rarity. The
    // autograph premium applies to Black Label, Mythicals, and Underground
    // just as it already applies to other signable player cards.
    const signed = card.autograph === true &&
      card.type !== 'team-season' && card.type !== 'topps-uniform' && card.type !== 'topps-1969-uniform';
    const autographPrice = signed ? Math.round((base * 12 + Number.EPSILON) * 100) / 100 : base;
    return boostedPrice(card, autographPrice);
  }

  window.DBLCardMarket = Object.freeze({
    profile, value, multipliers: MULT, playerMultiplier,
    listPlayerMultipliers, setPlayerMultiplier, updatePlayerMultiplier,
    removePlayerMultiplier, validatePlayerMultipliers,
    previewPlayerMultiplierMerge, mergePlayerMultipliers
  });
})();