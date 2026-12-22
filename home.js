(() => {
  const panel = document.getElementById('homePanel');
  const yearNode = document.getElementById('homeSeason');
  const stageNode = document.getElementById('homeStage');
  const content = document.getElementById('homeStageContent');
  const countNode = document.getElementById('homeSeasonCount');
  const highlights = document.getElementById('homeHighlightsContent');
  const hub = window.DBLLeagueFileHub;
  const stream = window.DBLLeagueStream;
  const teamBrand = window.DBLHomeTeamLogo;
  if (!panel || !yearNode || !countNode || !stageNode || !content
      || !highlights || !hub || !stream) return;

  const dashboard = document.getElementById('homeCurrentSeason');
  const dashboardContent = document.getElementById('homeCurrentSeasonContent');
  const bestPlayers = document.getElementById('homeBestPlayers');
  const bestContent = document.getElementById('homeBestPlayersContent');
  let activeFile = null;
  let fileVersion = 0;

  function asInteger(value) {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    return Number.isInteger(n) ? n : null;
  }
  function asText(value) {
    return typeof value === 'string' ? value.trim() : '';
  }
  function stageName(phase) {
    const names = {
      0: 'Preseason', 1: 'Regular Season', 2: 'Trade Deadline',
      3: 'Playoffs', 4: 'Draft Lottery', 5: 'Draft',
      6: 'After Draft', 7: 'Re-sign Players', 8: 'Free Agency'
    };
    return Object.prototype.hasOwnProperty.call(names, phase) ? names[phase] : 'Season';
  }
  function timelineValue(value, season) {
    if (!Array.isArray(value) || !value.length) return value;
    if (!value.every(row => row && typeof row === 'object' && 'value' in row)) return value;
    let selected = null;
    let selectedStart = -Infinity;
    for (const row of value) {
      const start = row.start === null || row.start === undefined ? -Infinity : Number(row.start);
      if (Number.isNaN(start) || start > season || start < selectedStart) continue;
      selected = row.value;
      selectedStart = start;
    }
    return selected;
  }
  function ordinal(number) {
    const suffix = number % 100 >= 11 && number % 100 <= 13
      ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[number % 10] || 'th');
    return number + suffix;
  }
  function seasonNumber(attrs, year) {
    const first = asInteger(attrs?.startingSeason);
    return first !== null && year !== null && year >= first
      ? year - first + 1 : null;
  }
  function bestOfLengths(attrs, season) {
    const value = timelineValue(attrs?.numGamesPlayoffSeries, season);
    if (Array.isArray(value)) return value.map(asInteger).filter(n => n !== null && n > 0);
    const n = asInteger(value);
    return n && n > 0 ? [n] : [];
  }
  function validImage(url) {
    const src = asText(url);
    return /^(https?:\/\/|data:image\/(?:png|jpeg|jpg|webp|gif);base64,)/i.test(src) ? src : '';
  }
  function teamColor(team) {
    const colors = Array.isArray(team?.colors) ? team.colors : [];
    const candidate = asText(colors[0]);
    return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(candidate) ? candidate : '';
  }
  function textElement(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.textContent = value == null ? '' : String(value);
    return node;
  }
  function message(text) {
    content.replaceChildren(textElement('p', 'home-message', text));
  }
  function teamFromFile(team, season) {
    const history = Array.isArray(team?.seasons) ? team.seasons : [];
    const row = history.find(s => asInteger(s?.season) === season);
    if (!row) return null;
    const region = asText(row.region) || asText(team.region);
    const nickname = asText(row.name) || asText(team.name);
    const abbrev = asText(row.abbrev) || asText(team.abbrev);
    const name = [region, nickname].filter(Boolean).join(' ') || abbrev || 'Unknown Team';
    const wins = asInteger(row.won);
    const losses = asInteger(row.lost);
    const record = wins !== null && losses !== null ? wins + '-' + losses : '—';
    // Prefer the smaller logo but try other historical URLs if a host/image
    // has gone away. Distinct sources avoid repeating a failed request.
    const logos = [row.imgURLSmall, row.imgURL, team.imgURLSmall, team.imgURL]
      .map(validImage).filter((src, index, urls) => src && urls.indexOf(src) === index);
    return { name, abbrev: abbrev || nickname || '—', record, logos,
      accent: teamColor(row) || teamColor(team),
      tid: asInteger(team.tid), playThroughInjuries: team.playThroughInjuries };
  }

  // Only current injuries count. Historical injury entries and ratings from
  // past seasons must not create a playoff availability marker.
  function hasQualifyingInjury(player, season) {
    const injury = player?.injury;
    const gamesRemaining = asInteger(injury?.gamesRemaining);
    if (gamesRemaining === null || gamesRemaining <= 0
        || asText(injury?.type).toLowerCase() === 'healthy') return false;
    const ratings = Array.isArray(player?.ratings) ? player.ratings : [];
    for (let i = ratings.length - 1; i >= 0; i--) {
      if (asInteger(ratings[i]?.season) === season) {
        return Number(ratings[i]?.ovr) > 50;
      }
    }
    return false;
  }

  // Basketball GM current team OVR: official playoff-weighted top-ten model.
  // Its injury-adjusted roster excludes players unavailable for the next game
  // and discounts the ratings of players eligible to play through injuries.
  function activePlayerRating(player, season, attrs, team) {
    const ratings = Array.isArray(player?.ratings) ? player.ratings : [];
    let current = null;
    for (let i = ratings.length - 1; i >= 0; i--) {
      if (asInteger(ratings[i]?.season) === season) {
        current = ratings[i];
        break;
      }
    }
    if (!current || !Number.isFinite(Number(current.ovr))) return null;
    let ovr = Number(current.ovr);
    const userTids = Array.isArray(attrs?.userTids)
      ? attrs.userTids : [attrs?.userTid];
    // BBGM disables scouting fuzz in God Mode or multi-team mode.
    if (!attrs?.godMode && userTids.length <= 1) {
      const fuzz = Number(current.fuzz);
      ovr = Math.round(Math.max(0, Math.min(100, ovr + (Number.isFinite(fuzz) ? fuzz : 0))));
    }
    const remaining = asInteger(player?.injury?.gamesRemaining) ?? 0;
    // AI-controlled clubs and spectator leagues use BBGM's [0, 4] default.
    const isUserTeam = !attrs?.spectator
      && userTids.some(tid => asInteger(tid) === team?.tid);
    const configured = isUserTeam && Array.isArray(team?.playThroughInjuries)
      ? asInteger(team.playThroughInjuries[1]) : null;
    const playThroughDays = configured === null ? 4 : configured;
    if (remaining > playThroughDays) return null;
    if (remaining > 0) ovr *= 1 - 0.025 * remaining;
    return ovr;
  }
  function currentPlayoffTeamOverall(playerRatings, attrs, season) {
    if (!playerRatings?.length) return null;
    const ratings = [...playerRatings].sort((a, b) => b - a).slice(0, 10);
    while (ratings.length < 10) ratings.push(0);
    const onCourt = asInteger(timelineValue(attrs?.numPlayersOnCourt, season)) ?? 5;
    let predictedMOV = -157.43;
    if (onCourt >= 5) {
      for (let i = 0; i < 10; i++) {
        predictedMOV += 0.6388 * Math.exp(-0.2245 * i) * ratings[i];
      }
    } else {
      // BBGM also supports custom formats with fewer than five on court.
      for (let i = 0; i < onCourt; i++) {
        predictedMOV += 0.6388 * Math.exp(-0.2245 * i) * ratings[i];
      }
      for (let i = 5; i < 10; i++) {
        predictedMOV += 0.6388 * Math.exp(-0.2245 * i) * ratings[onCourt + i - 5];
      }
      predictedMOV += 60 * (5 - onCourt) / 5;
    }
    // Playoff-mode BBGM OVR maps expected margin to the 0-100-like scale.
    return Math.round(predictedMOV * 50 / 15 + 10);
  }
  function updateTeamOveralls(rowsByTeam, rosterRatings, attrs, season) {
    for (const [tid, rows] of rowsByTeam) {
      const value = currentPlayoffTeamOverall(rosterRatings.get(tid), attrs, season);
      if (value === null) continue;
      for (const row of rows) {
        const record = row.querySelector('.home-playoff-record');
        if (!record) continue;
        record.textContent = (record.dataset.baseRecord || '—') + ' (' + value + ')';
        record.title = 'Current playoff team overall, adjusted for injuries: ' + value;
      }
    }
  }

  // A team can appear in multiple playoff rounds: update every occurrence.
  function updateInjuryMarkers(teamRows, count) {
    if (!teamRows || count <= 0) return;
    const description = count + ' injured player' + (count === 1 ? '' : 's')
      + ' with an overall rating above 50';
    for (const row of teamRows) {
      const name = row.querySelector('.home-playoff-name');
      if (!name) continue;
      let marker = name.querySelector('.home-playoff-injuries');
      if (!marker) {
        marker = document.createElement('span');
        marker.className = 'home-playoff-injuries';
        marker.setAttribute('role', 'img');
        name.appendChild(marker);
      }
      marker.textContent = '+'.repeat(count);
      marker.setAttribute('aria-label', description);
      marker.title = description;
    }
  }

  function participantRow(participant, seasonTeams) {
    const tid = asInteger(participant?.tid);
    const team = seasonTeams.get(tid) || {};
    const wins = asInteger(participant?.won);
    const seed = asInteger(participant?.seed);
    const line = document.createElement('div');
    line.className = 'home-playoff-team';
    if (tid !== null && tid >= 0) line.dataset.teamTid = String(tid);
    if (team.accent) line.style.setProperty('--home-team-accent', team.accent);

    const logoFrame = document.createElement('span');
    logoFrame.className = 'home-playoff-logo';
    const placeholder = () => textElement('span', 'home-logo-placeholder',
      (team.abbrev || '?').slice(0, 3));
    const logoSources = Array.isArray(team.logos) ? team.logos : [];
    if (logoSources.length) {
      const logo = document.createElement('img');
      // Decorative: the row itself carries the team name. An empty alt also
      // prevents broken-image text from spilling over nearby matchup rows.
      logo.alt = '';
      logo.loading = 'lazy';
      logo.decoding = 'async';
      logo.referrerPolicy = 'no-referrer';
      let sourceIndex = 0;
      logo.addEventListener('error', () => {
        sourceIndex++;
        if (sourceIndex < logoSources.length) {
          logo.src = logoSources[sourceIndex];
        } else {
          logoFrame.replaceChildren(placeholder());
        }
      });
      logo.src = logoSources[0];
      logoFrame.appendChild(logo);
    } else {
      logoFrame.appendChild(placeholder());
    }
    const info = document.createElement('div');
    info.className = 'home-playoff-team-info';
    const name = textElement('span', 'home-playoff-name',
      (seed === null ? '' : seed + '. ') + (team.abbrev || (tid === null ? 'TBD' : 'T' + tid)));
    name.title = team.name || '';
    const record = textElement('span', 'home-playoff-record', team.record || '—');
    record.dataset.baseRecord = team.record || '—';
    info.append(name, record);
    line.append(logoFrame, info,
      textElement('span', 'home-playoff-wins', wins === null ? '—' : wins));
    return line;
  }

  function matchupCard(matchup, seasonTeams) {
    const card = document.createElement('div');
    card.className = 'home-playoff-matchup';
    card.append(
      participantRow(matchup?.home, seasonTeams),
      participantRow(matchup?.away, seasonTeams)
    );
    return card;
  }
  function roundColumn(matchups, roundIndex, lengths, seasonTeams, label) {
    const column = document.createElement('div');
    column.className = 'home-playoff-round';
    column.setAttribute('aria-label', label);
    const games = document.createElement('div');
    games.className = 'home-playoff-matches';
    for (const matchup of matchups) games.appendChild(matchupCard(matchup, seasonTeams));
    column.appendChild(games);
    const length = lengths[roundIndex] ?? null;
    column.appendChild(textElement('div', 'home-playoff-bestof',
      length ? 'Best of ' + length : ''));
    return column;
  }
  function splitRound(round, firstCids) {
    if (firstCids.length >= 2) {
      const left = [], right = [];
      for (const series of round) {
        const cid = asInteger(series?.home?.cid) ?? asInteger(series?.away?.cid);
        if (cid === firstCids[0]) left.push(series);
        else if (cid === firstCids[1]) right.push(series);
        else if (left.length <= right.length) left.push(series);
        else right.push(series);
      }
      return [left, right];
    }
    const middle = Math.ceil(round.length / 2);
    return [round.slice(0, middle), round.slice(middle)];
  }
  function bracketSideCids(attrs, year, openingRound) {
    const cids = [];
    for (const series of openingRound) {
      const cid = asInteger(series?.home?.cid) ?? asInteger(series?.away?.cid);
      if (cid !== null && !cids.includes(cid)) cids.push(cid);
    }
    if (cids.length < 2) return cids;
    const conferences = timelineValue(attrs?.confs, year);
    if (!Array.isArray(conferences)) return cids;
    const named = (pattern) => conferences.find(conf =>
      cids.includes(asInteger(conf?.cid)) && pattern.test(asText(conf?.name)));
    const west = named(/\b(?:west(?:ern|ward)?|pacific)\b/i);
    const east = named(/\b(?:east(?:ern)?|atlantic)\b/i);
    if (west && east && west.cid !== east.cid) {
      return [asInteger(west.cid), asInteger(east.cid),
        ...cids.filter(cid => cid !== asInteger(west.cid) && cid !== asInteger(east.cid))];
    }
    if (west) return [asInteger(west.cid), ...cids.filter(cid => cid !== asInteger(west.cid))];
    if (east) return [...cids.filter(cid => cid !== asInteger(east.cid)), asInteger(east.cid)];
    return cids;
  }
  function renderBracket(record, attrs, seasonTeams, year) {
    const rounds = Array.isArray(record?.series)
      ? record.series.filter(round => Array.isArray(round) && round.length) : [];
    if (!rounds.length) {
      message('Playoff pairings have not been generated in this league file yet.');
      return;
    }

    const cids = bracketSideCids(attrs, year, rounds[0]);
    const lengths = bestOfLengths(attrs, year);
    const west = document.createElement('div');
    west.className = 'home-bracket-side home-bracket-left';
    const east = document.createElement('div');
    east.className = 'home-bracket-side home-bracket-right';
    const finals = document.createElement('div');
    finals.className = 'home-bracket-finals';
    let hasFinals = false;

    for (let index = 0; index < rounds.length; index++) {
      const round = rounds[index];
      // A single cross-conference matchup is the finals. A one-round
      // single-conference tournament is still displayed as its own bracket.
      const isFinal = index > 0 && round.length === 1
        && cids.length >= 2
        && asInteger(round[0]?.home?.cid) !== asInteger(round[0]?.away?.cid);
      if (isFinal) {
        finals.appendChild(roundColumn(round, index, lengths, seasonTeams, 'Finals'));
        hasFinals = true;
        continue;
      }
      if (cids.length < 2 && round.length === 1) {
        west.appendChild(roundColumn(round, index, lengths, seasonTeams, 'Round ' + (index + 1)));
        continue;
      }
      const [left, right] = splitRound(round, cids);
      if (left.length) west.appendChild(roundColumn(left, index, lengths, seasonTeams, 'Round ' + (index + 1)));
      if (right.length) east.insertBefore(roundColumn(right, index, lengths, seasonTeams, 'Round ' + (index + 1)), east.firstChild);
    }
    const bracket = document.createElement('div');
    bracket.className = 'home-playoff-bracket';
    if (!east.children.length && !hasFinals) bracket.classList.add('home-playoff-one-side');
    bracket.appendChild(west);
    if (hasFinals) bracket.appendChild(finals);
    bracket.appendChild(east);
    content.replaceChildren(bracket);
  }


  // Every highlight is derived from the saved regular-season statistics.
  // Traded players may have multiple rows for one year; aggregate those
  // before ranking them, and never count playoff statistics twice.
  const STAT_KEYS = ['gp', 'pts', 'min', 'ows', 'dws', 'ast', 'blk', 'orb', 'drb', 'stl', 'tp'];
  const CAREER_METRICS = [
    { key: 'ws', label: 'win shares' },
    { key: 'pts', label: 'points' },
    { key: 'reb', label: 'rebounds' },
    { key: 'blk', label: 'blocks' },
    { key: 'ast', label: 'assists' }
  ];
  const RECORD_METRICS = [
    { key: 'ppg', label: 'scoring average', unit: 'PPG', digits: 1 },
    { key: 'ws', label: 'win shares', unit: 'WS', digits: 1 },
    { key: 'apg', label: 'assists per game', unit: 'APG', digits: 1 },
    { key: 'rpg', label: 'rebounds per game', unit: 'RPG', digits: 1 },
    { key: 'bpg', label: 'blocks per game', unit: 'BPG', digits: 1 },
    { key: 'spg', label: 'steals per game', unit: 'SPG', digits: 1 },
    { key: 'points', label: 'points scored', unit: 'points', digits: 0 },
    { key: 'assists', label: 'assists', unit: 'assists', digits: 0 },
    { key: 'rebounds', label: 'rebounds', unit: 'rebounds', digits: 0 },
    { key: 'blocks', label: 'blocks', unit: 'blocks', digits: 0 }
  ];
  function emptyStatLine() {
    return { gp: 0, pts: 0, min: 0, ows: 0, dws: 0, ast: 0,
      blk: 0, orb: 0, drb: 0, stl: 0, tp: 0 };
  }
  function seasonMetrics(stats, year, attrs) {
    const games = asInteger(timelineValue(attrs?.numGames, year));
    const eligible = stats.gp >= Math.max(10, Math.ceil((games || 40) / 2));
    const ws = stats.ows + stats.dws;
    return {
      ws, points: stats.pts, assists: stats.ast,
      rebounds: stats.orb + stats.drb, blocks: stats.blk,
      ppg: eligible ? stats.pts / stats.gp : null,
      apg: eligible ? stats.ast / stats.gp : null,
      rpg: eligible ? (stats.orb + stats.drb) / stats.gp : null,
      bpg: eligible ? stats.blk / stats.gp : null,
      spg: eligible ? stats.stl / stats.gp : null,
      ws48: eligible && stats.min > 0 ? ws * 48 / stats.min : null
    };
  }
  function createHighlightCollector(year, attrs) {
    const people = [];
    const historical = new Map();
    const currentRecords = new Map();
    const ws48 = [], scoring = [], winShares = [], currentScoring = [];
    function offerRecord(bucket, metric, value, person, statsYear) {
      if (!Number.isFinite(value)) return;
      const previous = bucket.get(metric);
      if (!previous || value > previous.value) {
        bucket.set(metric, { value, name: person.name, year: statsYear });
      }
    }
    function addPlayer(player) {
      if (!Array.isArray(player?.stats)) return;
      const seasons = new Map();
      for (const row of player.stats) {
        const statsYear = asInteger(row?.season);
        if (statsYear === null || statsYear > year || row.playoffs || asInteger(row.tid) < 0) continue;
        let stats = seasons.get(statsYear);
        if (!stats) {
          stats = emptyStatLine();
          seasons.set(statsYear, stats);
        }
        for (const key of STAT_KEYS) {
          const value = Number(row[key]);
          if (Number.isFinite(value)) stats[key] += value;
        }
      }
      if (!seasons.size) return;
      const person = {
        pid: asInteger(player.pid),
        name: [asText(player.firstName), asText(player.lastName)].filter(Boolean).join(' ') || 'Unknown player',
        before: { ws: 0, blk: 0, ast: 0, pts:0, reb:0 },
        now: { ws: 0, blk: 0, ast: 0, pts:0, reb:0 },
        playedThisYear: seasons.has(year)
      };
      for (const [statsYear, stats] of seasons) {
        const numbers = seasonMetrics(stats, statsYear, attrs);
        const bucket = statsYear === year ? currentRecords : historical;
        for (const metric of RECORD_METRICS) {
          offerRecord(bucket, metric.key, numbers[metric.key], person, statsYear);
        }
        if (statsYear < year) {
          person.before.ws += numbers.ws;
          person.before.blk += numbers.blocks;
          person.before.ast += numbers.assists;
          person.before.pts += numbers.points;
          person.before.reb += numbers.rebounds;
        }
        person.now.ws += numbers.ws;
        person.now.blk += numbers.blocks;
        person.now.ast += numbers.assists;
        person.now.pts += numbers.points;
        person.now.reb += numbers.rebounds;
        if (statsYear === year) {
          if (stats.gp > 0) {
            winShares.push({name:person.name,value:numbers.ws});
            currentScoring.push({name:person.name,value:stats.pts/stats.gp,gp:stats.gp});
          }
          if (numbers.ws48 !== null) ws48.push({ name: person.name, value: numbers.ws48 });
          if (numbers.ppg !== null) scoring.push({ name: person.name, value: numbers.ppg });
        }
      }
      if (person.pid !== null) people.push(person);
    }
    function careerClimbs() {
      const climbs = [];
      for (const metric of CAREER_METRICS) {
        const byBefore = [...people].sort((a, b) =>
          b.before[metric.key] - a.before[metric.key] || a.pid - b.pid);
        const byNow = [...people].sort((a, b) =>
          b.now[metric.key] - a.now[metric.key] || a.pid - b.pid);
        const oldRanks = new Map(byBefore.map((p, i) => [p.pid, i + 1]));
        const newRanks = new Map(byNow.map((p, i) => [p.pid, i + 1]));
        const climber = byNow.find(p => {
          const rank = newRanks.get(p.pid);
          return p.playedThisYear && rank <= 10 && oldRanks.get(p.pid) > rank;
        });
        if (!climber) continue;
        const oldRank = oldRanks.get(climber.pid), newRank = newRanks.get(climber.pid);
        const passed = byBefore.filter(p =>
          oldRanks.get(p.pid) < oldRank && newRanks.get(p.pid) > newRank);
        // Prefer a notable player who also appeared this season when possible.
        const notable = passed.find(p => p.playedThisYear) || passed[0];
        climbs.push({ name: climber.name, category: metric.label,
          oldRank, newRank, passedName: notable?.name || '',
          others: Math.max(0, passed.length - 1) });
      }
      return climbs;
    }
    function finish() {
      const sortLeaders = rows => rows.sort((a, b) =>
        b.value - a.value || a.name.localeCompare(b.name)).slice(0, 3);
      const records = [];
      for (const metric of RECORD_METRICS) {
        const previous = historical.get(metric.key), current = currentRecords.get(metric.key);
        if (previous && current && current.value > previous.value + 1e-7) {
          records.push({ ...metric, current, previous });
        }
      }
      const minGames = Math.max(1,Math.min(10,Math.ceil(currentScoring.reduce((max,p)=>Math.max(max,p.gp),0)/2)));
      return { ws48: sortLeaders(ws48), scoring: sortLeaders(scoring),
        winShares:sortLeaders(winShares), currentScoring:sortLeaders(currentScoring.filter(p=>p.gp>=minGames)),
        climbs: careerClimbs(), records };
    }
    return { addPlayer, finish };
  }
  function createHighlightsColumn(heading, className = 'home-highlights-column') {
    const column = document.createElement('div');
    column.className = className;
    if (heading) column.appendChild(textElement('h3', '', heading));
    return column;
  }
  function highlightedName(name, prominent = true) {
    return textElement(prominent ? 'strong' : 'span',
      'home-highlights-name' + (prominent ? '' : ' home-highlights-name-secondary'),
      name);
  }
  function addInlineHighlights(column, label, entries) {
    const group = document.createElement('div');
    group.className = 'home-highlights-line';
    group.appendChild(textElement('p', 'home-highlights-label', label));
    if (!entries.length) {
      group.appendChild(textElement('p', 'home-highlights-empty', 'Not available yet'));
    } else {
      const list = document.createElement('ul');
      list.className = 'home-highlights-leaders';
      for (const entry of entries) {
        const item = document.createElement('li');
        item.appendChild(entry.team && teamBrand
          ? teamBrand.inline(entry.team, entry.name, 'home-highlights-name')
          : highlightedName(entry.name));
        item.appendChild(document.createTextNode(' ' + entry.value));
        list.appendChild(item);
      }
      group.appendChild(list);
    }
    column.appendChild(group);
  }
  function addHighlightBullets(column, entries) {
    if (!entries.length) {
      column.appendChild(textElement('p', 'home-highlights-empty', 'No new records to report.'));
      return;
    }
    const list = document.createElement('ul');
    for (const entry of entries) {
      const item = document.createElement('li');
      item.appendChild(highlightedName(entry.name));
      // Only the player achieving the milestone is bold. Players being
      // passed (including previous record holders) retain the accent color.
      if (Array.isArray(entry.parts)) {
        for (const part of entry.parts) {
          if (part.name !== undefined) item.appendChild(highlightedName(part.name, false));
          else item.appendChild(document.createTextNode(part.text || ''));
        }
      } else {
        item.appendChild(document.createTextNode(entry.description || ''));
      }
      list.appendChild(item);
    }
    column.appendChild(list);
  }
  function renderHighlights(standings, summary) {
    const sortedTeams = [...standings]
      .filter(team => team.wins !== null && team.losses !== null && team.wins + team.losses > 0)
      .sort((a, b) => (b.wins / (b.wins + b.losses)) - (a.wins / (a.wins + a.losses))
        || b.wins - a.wins || a.abbrev.localeCompare(b.abbrev)).slice(0, 3);
    const left = createHighlightsColumn();
    addInlineHighlights(left, 'Best regular season:',
      sortedTeams.map(t => ({ name: t.abbrev, value: t.wins + '-' + t.losses, team: t })));
    addInlineHighlights(left, 'Win Shares / 48 Minutes leaders:',
      summary.ws48.map(p => ({ name: p.name, value: p.value.toFixed(3) + ' WS/48' })));
    addInlineHighlights(left, 'Scoring leaders:',
      summary.scoring.map(p => ({ name: p.name, value: p.value.toFixed(1) + ' ppg' })));

    const stories = createHighlightsColumn();
    stories.classList.add('home-highlights-stories');
    const middle = createHighlightsColumn('Climbing the charts this year:', 'home-highlights-story');
    addHighlightBullets(middle, summary.climbs.map(c => ({
      name: c.name,
      parts: [
        { text: ' moved from No. ' + c.oldRank + ' to No. ' + c.newRank
          + ' all-time in ' + c.category },
        ...(c.passedName ? [
          { text: ', passing ' },
          { name: c.passedName },
          { text: c.others ? ' and ' + c.others
            + ' other' + (c.others === 1 ? '' : 's') : '' }
        ] : []),
        { text: '.' }
      ]
    })));

    const right = createHighlightsColumn('Season records broken:', 'home-highlights-story');
    addHighlightBullets(right, summary.records.map(r => ({
      name: r.current.name,
      parts: [
        { text: ' set a new single-season ' + r.label + ' record with '
          + r.current.value.toFixed(r.digits) + ' ' + r.unit + ' (previous: ' },
        { name: r.previous.name },
        { text: ', ' + r.previous.value.toFixed(r.digits)
          + ' in ' + r.previous.year + ').' }
      ]
    })));
    const grid = document.createElement('div');
    grid.className = 'home-highlights-grid';
    stories.append(middle, right);
    grid.append(left, stories);
    highlights.replaceChildren(grid);
  }

  // Share the existing streaming player pass with the playoff highlights.
  function currentPlayer(player,season,teams) {
    const tid=asInteger(player?.tid), pid=asInteger(player?.pid);
    if (pid===null || tid===null || tid<0 || !teams.has(tid)) return null;
    const rating=(Array.isArray(player.ratings)?player.ratings:[]).filter(r=>asInteger(r.season)===season).slice(-1)[0];
    if (!rating || rating.ovr==null || !Number.isFinite(Number(rating.ovr))) return null;
    return {pid,tid,name:[asText(player.firstName),asText(player.lastName)].filter(Boolean).join(' ')||'Unknown player',
      ovr:Number(rating.ovr),pos:asText(rating.pos)||asText(player.pos)||'—',
      photo:validImage(player.imgURL)||validImage(player.imgURLSmall),team:teams.get(tid)};
  }
  function topPlayerInsert(top,p) {
    if (!p) return;
    top.push(p);
    top.sort((a,b)=>b.ovr-a.ovr||a.name.localeCompare(b.name)||a.pid-b.pid);
    if(top.length>10) top.pop();
  }
  function renderBestPlayers(players) {
    if (!bestPlayers || !bestContent) return;
    bestPlayers.hidden=false;
    bestContent.replaceChildren();
    if (!players.length) {
      bestContent.appendChild(textElement('p','home-highlights-empty','No current player ratings available.'));
      return;
    }
    for(const player of players) {
      const tile=textElement('article','home-best-player','');
      const portrait=textElement('div','home-best-portrait','');
      const initials=textElement('span','home-best-initials',player.name.split(/\s+/).slice(0,2).map(s=>s[0]).join(''));
      portrait.appendChild(initials);
      if(player.photo) {
        const img=document.createElement('img');
        img.alt=player.name; img.loading='lazy'; img.decoding='async';
        img.referrerPolicy='no-referrer';
        img.addEventListener('error',()=>img.remove());
        img.src=player.photo;
        portrait.appendChild(img);
      }
      const meta=textElement('div','home-best-meta','');
      const badge=textElement('span','home-best-team',player.team.abbrev);
      if(player.team.accent) {
        badge.style.backgroundColor=player.team.accent;
        const hex=player.team.accent.slice(1);
        const full=hex.length===3?hex.split('').map(c=>c+c).join(''):hex;
        const rgb=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16));
        badge.style.color=(rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000>150?'#151515':'#fff';
      }
      meta.append(badge,textElement('span','',' '+player.pos+' · '+player.ovr+' OVR'));
      tile.append(portrait,textElement('strong','home-best-name',player.name),meta);
      bestContent.appendChild(tile);
    }
  }
  function renderCurrentSeason(season,phase,standings,summary) {
    if(!dashboard||!dashboardContent)return;
    dashboard.hidden=false;
    document.getElementById('homeCurrentSeasonTitle').textContent=season+' · '+stageName(phase);
    const grid=textElement('div','home-current-summary','');
    const leaders=standings.filter(t=>t.wins!==null&&t.losses!==null&&t.wins+t.losses>0)
      .sort((a,b)=>b.wins/(b.wins+b.losses)-a.wins/(a.wins+a.losses)||b.wins-a.wins||a.abbrev.localeCompare(b.abbrev)).slice(0,3);
    addInlineHighlights(grid,'Best records so far:',leaders.map(t=>({name:t.abbrev,value:t.wins+'–'+t.losses,team:t})));
    addInlineHighlights(grid,'Win shares leaders:',summary.winShares.map(p=>({name:p.name,value:p.value.toFixed(1)})));
    addInlineHighlights(grid,'Scoring leaders:',summary.currentScoring.map(p=>({name:p.name,value:p.value.toFixed(1)+' PPG'})));
    const climbs=createHighlightsColumn('Climbing the charts:','home-current-climbs');
    addHighlightBullets(climbs,summary.climbs.map(c=>({name:c.name,parts:[
      {text:' moved from No. '+c.oldRank+' to No. '+c.newRank+' all-time in '+c.category},
      ...(c.passedName?[{text:', passing '},{name:c.passedName},{text:c.others?' and '+c.others+' other'+(c.others===1?'':'s'):''}]:[]),
      {text:'.'}
    ]})));
    grid.appendChild(climbs);
    const links=textElement('div','home-dashboard-links','');
    for(const [label,id] of [['All-time ranks','allTimeLeadersTabBtn'],['Teams','teamsTabBtn']]) {
      const button=textElement('button','action-btn',label+' →');
      button.type='button';
      button.addEventListener('click',()=>{document.getElementById(id)?.click();window.scrollTo(0,0);});
      links.appendChild(button);
    }
    grid.appendChild(links);
    dashboardContent.replaceChildren(grid);
  }
  async function renderRecentFeats(file,season,isCurrent) {
    const feats=[];
    try {
      await stream.forEachTopLevelArrayItem(file,'playerFeats',feat=>{
        if(!isCurrent()||asInteger(feat.season)!==season)return;
        const stats=feat.stats||{};
        const n=k=>Number.isFinite(Number(stats[k]))?Number(stats[k]):0;
        const reb=stats.trb!=null?n('trb'):n('orb')+n('drb');
        const parts=[[n('pts'),'points',20],[reb,'rebounds',10],[n('ast'),'assists',8],[n('blk'),'blocks',5],[n('stl'),'steals',5]]
          .filter(([v,,min])=>v>=min).map(([v,label])=>v+' '+label);
        if(!parts.length)return;
        const name=asText(feat.name)||[asText(feat.firstName),asText(feat.lastName)].filter(Boolean).join(' ');
        if(!name)return;
        feats.push({name,parts,gid:asInteger(feat.gid)??-1,score:n('pts')+reb+n('ast')*1.5+n('blk')*2+n('stl')*2});
        feats.sort((a,b)=>b.gid-a.gid||b.score-a.score);
        if(feats.length>5)feats.pop();
      });
      if(!isCurrent()||!feats.length||!dashboardContent)return;
      const list=textElement('div','home-recent-feats','');
      list.appendChild(textElement('h4','','Recent player feats'));
      for(const feat of feats) {
        const row=textElement('div','home-recent-feat','');
        row.append(textElement('span','home-feat-badge','FEAT'),textElement('p','',''));
        row.lastChild.append(highlightedName(feat.name),document.createTextNode(' recorded '+feat.parts.join(', ')+'.'));
        list.appendChild(row);
      }
      dashboardContent.appendChild(list);
    } catch(error) { if(isCurrent()) console.warn('Home player feats unavailable.',error); }
  }

  async function load(file) {
    const token = ++fileVersion;
    activeFile = file;
    yearNode.textContent = '—';
    countNode.textContent = '— season';
    stageNode.textContent = file ? 'Loading season…' : 'No league file loaded';
    content.replaceChildren();
    highlights.replaceChildren();
    highlights.parentElement.hidden = true;
    content.parentElement.hidden = true;
    if(dashboard)dashboard.hidden=true;
    if(bestPlayers)bestPlayers.hidden=true;
    const franchisePanel=document.getElementById('homeFranchiseRecords');
    if(franchisePanel)franchisePanel.hidden=true;
    document.getElementById('homeFranchiseRecordsContent')?.replaceChildren();
    dashboardContent?.replaceChildren();
    bestContent?.replaceChildren();
    if (file) highlights.appendChild(textElement('p', 'home-highlights-empty', 'Loading season highlights…'));
    if (!file) return;
    if (!stream.readTopLevelValue || !stream.forEachTopLevelArrayItem) {
      stageNode.textContent = 'League reader unavailable';
      return;
    }
    const isCurrent = () => token === fileVersion && activeFile === file;
    try {
      const attrs = await stream.readTopLevelValue(file, 'gameAttributes') || {};
      if (!isCurrent()) return;
      const season = asInteger(attrs.season);
      const phase = asInteger(attrs.phase);
      yearNode.textContent = season === null ? '—' : String(season);
      const nth = seasonNumber(attrs, season);
      countNode.textContent = nth === null ? 'season unavailable' : ordinal(nth) + ' season';
      stageNode.textContent = stageName(phase);
      if (season === null) {
        highlights.replaceChildren(textElement('p', 'home-highlights-empty', 'Season unavailable.'));
        return;
      }
      let seriesRecord = null;
      if (phase===3) {
        highlights.parentElement.hidden = false;
        content.parentElement.hidden = false;
        await stream.forEachTopLevelArrayItem(file, 'playoffSeries', record => {
          if (asInteger(record?.season) === season) seriesRecord = record;
        });
        if (!isCurrent()) return;
        if (!seriesRecord) message('No playoff bracket has been saved for this season yet.');
      }

      const participating = new Set();
      for (const round of seriesRecord?.series || []) {
        if (!Array.isArray(round)) continue;
        for (const matchup of round) {
          for (const side of ['home', 'away']) {
            const tid = asInteger(matchup?.[side]?.tid);
            if (tid !== null) participating.add(tid);
          }
        }
      }
      const seasonTeams = new Map(), allCurrentTeams = new Map();
      const standings = [];
      const franchiseRecords=window.DBLHomeFranchiseRecords?.create(season,phase,asInteger(timelineValue(attrs.numGames,season)));
      await stream.forEachTopLevelArrayItem(file, 'teams', team => {
        const tid = asInteger(team?.tid);
        franchiseRecords?.addTeam(team);
        const details = teamFromFile(team, season);
        if (!details) return;
        const seasonRow = Array.isArray(team.seasons)
          ? team.seasons.find(row => asInteger(row?.season) === season) : null;
        allCurrentTeams.set(tid,details);
        standings.push({ abbrev: details.abbrev, logos: details.logos,
          wins: asInteger(seasonRow?.won), losses: asInteger(seasonRow?.lost) });
        if (participating.has(tid)) seasonTeams.set(tid, details);
      });
      if (!isCurrent()) return;
      if(seriesRecord) renderBracket(seriesRecord, attrs, seasonTeams, season);

      // Keep the bracket visible while the (potentially large) players array
      // streams. Update the compact + markers as qualifying players arrive.
      const rowsByTeam = new Map();
      for (const row of content.querySelectorAll('.home-playoff-team[data-team-tid]')) {
        const tid = asInteger(row.dataset.teamTid);
        if (!rowsByTeam.has(tid)) rowsByTeam.set(tid, []);
        rowsByTeam.get(tid).push(row);
      }
      const injuryCounts = new Map();
      const rosterRatings = new Map();
      const collector = createHighlightCollector(season, attrs), topPlayers = [];
      try {
        await stream.forEachTopLevelArrayItem(file, 'players', player => {
          if (!isCurrent()) return;
          collector.addPlayer(player);
          franchiseRecords?.addPlayer(player);
          topPlayerInsert(topPlayers,currentPlayer(player,season,allCurrentTeams));
          const tid = asInteger(player?.tid);
          if (tid === null || tid < 0 || !participating.has(tid)) return;
          const rating = activePlayerRating(player, season, attrs, seasonTeams.get(tid));
          if (rating !== null) {
            if (!rosterRatings.has(tid)) rosterRatings.set(tid, []);
            rosterRatings.get(tid).push(rating);
          }
          if (!hasQualifyingInjury(player, season)) return;
          const count = (injuryCounts.get(tid) || 0) + 1;
          injuryCounts.set(tid, count);
          updateInjuryMarkers(rowsByTeam.get(tid), count);
        });
        if (isCurrent()) {
          updateTeamOveralls(rowsByTeam, rosterRatings, attrs, season);
          const summary=collector.finish();
          if(phase===3) renderHighlights(standings,summary);
          renderCurrentSeason(season,phase,standings,summary);
          renderBestPlayers(topPlayers);
          if(franchiseRecords)window.DBLHomeFranchiseRecords.render(season,franchiseRecords.finish());
          void renderRecentFeats(file,season,isCurrent);
        }
      } catch (error) {
        // A damaged players collection must not erase the existing bracket.
        if (isCurrent()) {
          console.warn('Could not load Home season highlights or injury markers.', error);
          highlights.replaceChildren(textElement('p', 'home-highlights-empty',
            'Could not read season highlights from this league file.'));
        }
      }
    } catch (error) {
      if (!isCurrent()) return;
      console.warn('Could not load Home playoff bracket.', error);
      message('Could not read the playoff bracket from this league file.');
    }
  }

  hub.subscribe(({ file }) => { void load(file); });
  window.DBLHome = Object.freeze({ stageName, bestOfLengths });
})();