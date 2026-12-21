import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createTeam,
  createPlayer,
  calculateStrikeRate,
  calculateEconomy,
  formatOvers,
  getProjectedScore,
  determineManOfTheMatch,
  getDismissalText,
} from '../utils/cricketLogic';
import {
  normalizePlayerName,
  extractPlayerStatsFromMatch,
  aggregateCareerStats,
  getPlayerBadges,
} from '../utils/playerStats';
import {
  generateKnockoutFixtures,
  generateLeagueFixtures,
  initPointsTable,
  processMatchResult,
} from '../utils/tournamentLogic';
import { DismissalType, Match, MatchStatus, Tournament } from '../types';

/** Helper that mirrors the All-Out Cricket Rule in App.tsx */
function evaluateAllOutRule(squadSize: number, wickets: number, isSuperOver = false) {
  const maxWicketsForSquad = Math.max(1, squadSize - 1);
  const wicketsLimit = isSuperOver ? Math.min(2, maxWicketsForSquad) : maxWicketsForSquad;
  return {
    wicketsLimit,
    isAllOut: wickets >= wicketsLimit,
  };
}

describe('Functional Testing — Cricket Scoring Engine & Rules (MOD-SCORE)', () => {
  it('TC-FUNC-004: calculates strike rate, economy, overs formatting, and projected score accurately', () => {
    assert.equal(calculateStrikeRate(0, 0), '0.00');
    assert.equal(calculateStrikeRate(45, 30), '150.00');
    assert.equal(calculateEconomy(0, 0), '0.00');
    assert.equal(calculateEconomy(24, 18), '8.00');
    assert.equal(formatOvers(0), '0.0');
    assert.equal(formatOvers(6), '1.0');
    assert.equal(formatOvers(14), '2.2');
    assert.equal(getProjectedScore(0, 0, 10), '0');
    assert.equal(getProjectedScore(40, 24, 10), '100');
  });

  it('TC-FUNC-004b: maps every DismissalType enum value to scorecard notation', () => {
    assert.equal(getDismissalText(DismissalType.BOWLED), 'b');
    assert.equal(getDismissalText(DismissalType.CAUGHT), 'c');
    assert.equal(getDismissalText(DismissalType.LBW), 'lbw');
    assert.equal(getDismissalText(DismissalType.RUN_OUT), 'run out');
    assert.equal(getDismissalText(DismissalType.STUMPED), 'st');
    assert.equal(getDismissalText(DismissalType.HIT_WICKET), 'hw');
    assert.equal(getDismissalText(DismissalType.OBSTRUCTING_FIELD), 'obs. field');
    assert.equal(getDismissalText(DismissalType.NONE), '');
  });

  it('TC-FUNC-001 & TC-REG-004: enforces N-1 All-Out rule across BVA squad sizes (2, 4, 11)', () => {
    // 2-player squad -> 1 wicket is All Out
    assert.equal(evaluateAllOutRule(2, 0).isAllOut, false);
    assert.equal(evaluateAllOutRule(2, 1).isAllOut, true);

    // 4-player squad (BUG-006 regression) -> 2 wickets OK, 3 wickets = All Out
    assert.equal(evaluateAllOutRule(4, 2).isAllOut, false);
    assert.equal(evaluateAllOutRule(4, 3).isAllOut, true);

    // Standard 11-player squad -> 9 wickets OK, 10 wickets = All Out
    assert.equal(evaluateAllOutRule(11, 9).isAllOut, false);
    assert.equal(evaluateAllOutRule(11, 10).isAllOut, true);

    // Super Over caps wickets at 2 even for 11-player teams
    assert.equal(evaluateAllOutRule(11, 2, true).isAllOut, true);
  });

  it('TC-FUNC-005: selects Man of the Match strictly from the winning team', () => {
    const teamA = createTeam('Warriors', 'team-a');
    const teamB = createTeam('Titans', 'team-b');

    const loserHero = createPlayer('Opponent Star', teamA.id, true);
    loserHero.runs = 110;
    loserHero.fours = 10;
    loserHero.sixes = 6;
    teamA.players.push(loserHero);

    const winnerBatter = createPlayer('Roshan Yadav', teamB.id, true);
    winnerBatter.runs = 65;
    winnerBatter.fours = 6;
    winnerBatter.sixes = 3;
    winnerBatter.wickets = 3;
    teamB.players.push(winnerBatter);

    const winnerHelper = createPlayer('Abhishek', teamB.id);
    winnerHelper.runs = 15;
    teamB.players.push(winnerHelper);

    const match: Match = {
      id: 'm-1',
      date: Date.now(),
      status: MatchStatus.COMPLETED,
      totalOvers: 10,
      teamA,
      teamB,
      currentInnings: 2,
      balls: [],
      winningTeamId: teamB.id,
    };

    assert.equal(determineManOfTheMatch(match), winnerBatter.id);
    assert.equal(determineManOfTheMatch({ ...match, winningTeamId: undefined }), '');
  });
});

describe('Functional Testing — Tournament Brackets & NRR (MOD-TOURN)', () => {
  it('TC-FUNC-007: generates N*(N-1)/2 league fixtures, computes NRR points table, and spawns IPL playoffs', () => {
    const teams = ['Warriors', 'Titans', 'Royals', 'Kings'];
    const fixtures = generateLeagueFixtures(teams);
    assert.equal(fixtures.length, 6, '4-team round-robin must yield 6 fixtures');

    let tournament: Tournament = {
      id: 't-1',
      name: 'Premier Cup',
      date: Date.now(),
      format: 'LEAGUE',
      overs: 10,
      teams,
      fixtures,
      pointsTable: initPointsTable(teams),
      status: 'ACTIVE',
      currentRound: 1,
    };

    // Simulate completing all 6 league fixtures
    for (let i = 0; i < fixtures.length; i++) {
      const f = tournament.fixtures[i];
      const matchId = `m-league-${i}`;
      f.matchId = matchId;

      const tA = createTeam(f.team1, `id-${f.team1}`);
      tA.totalRuns = 120;
      tA.overs = 60;
      tA.wickets = 2;

      const tB = createTeam(f.team2, `id-${f.team2}`);
      tB.totalRuns = 95;
      tB.overs = 60;
      tB.wickets = 5;

      const completed: Match = {
        id: matchId,
        date: Date.now(),
        status: MatchStatus.COMPLETED,
        totalOvers: 10,
        teamA: tA,
        teamB: tB,
        currentInnings: 2,
        balls: [],
        winningTeamId: tA.id,
      };
      tournament = processMatchResult(tournament, completed);
    }

    assert.equal(tournament.currentRound, 2, 'League completion should generate Round 2 Playoffs');
    const labels = tournament.fixtures.map((f) => f.label);
    assert.ok(labels.includes('Qualifier 1'));
    assert.ok(labels.includes('Eliminator'));
    assert.ok(labels.includes('Qualifier 2'));
    assert.ok(labels.includes('Final'));
    // Points table sorted descending
    assert.ok(tournament.pointsTable[0].points >= tournament.pointsTable[1].points);
  });

  it('TC-FUNC-008: generates 4-team knockout bracket and advances winners to Final & Champion', () => {
    const teams = ['A', 'B', 'C', 'D'];
    let tournament: Tournament = {
      id: 't-ko',
      name: 'Knockout Bash',
      date: Date.now(),
      format: 'KNOCKOUT',
      overs: 5,
      teams,
      fixtures: generateKnockoutFixtures(teams),
      pointsTable: [],
      status: 'ACTIVE',
      currentRound: 1,
    };

    assert.equal(tournament.fixtures.length, 2);
    assert.ok(tournament.fixtures[0].label.startsWith('Semi-Final'));

    // Complete Semi-Finals
    for (let i = 0; i < 2; i++) {
      const f = tournament.fixtures[i];
      f.matchId = `ko-sf-${i}`;
      const tA = createTeam(f.team1, `id-${f.team1}`);
      const tB = createTeam(f.team2, `id-${f.team2}`);
      tA.totalRuns = 60;
      tB.totalRuns = 50;
      tournament = processMatchResult(tournament, {
        id: f.matchId,
        date: Date.now(),
        status: MatchStatus.COMPLETED,
        totalOvers: 5,
        teamA: tA,
        teamB: tB,
        currentInnings: 2,
        balls: [],
        winningTeamId: tA.id,
      });
    }

    assert.equal(tournament.currentRound, 2);
    const finalFix = tournament.fixtures.find((f) => f.round === 2);
    assert.ok(finalFix && finalFix.label.startsWith('Final'));

    // Complete Final
    finalFix.matchId = 'ko-final';
    const finA = createTeam(finalFix.team1, 'fin-a');
    const finB = createTeam(finalFix.team2, 'fin-b');
    finA.totalRuns = 80;
    finB.totalRuns = 75;
    tournament = processMatchResult(tournament, {
      id: 'ko-final',
      date: Date.now(),
      status: MatchStatus.COMPLETED,
      totalOvers: 5,
      teamA: finA,
      teamB: finB,
      currentInnings: 2,
      balls: [],
      winningTeamId: finA.id,
    });

    assert.equal(tournament.status, 'COMPLETED');
    assert.equal(tournament.champion, finalFix.team1);
  });
});

describe('Functional Testing — Career Stats & Badge Boundaries (MOD-STATS)', () => {
  it('TC-FUNC-009: aggregates career metrics and unlocks exact boundary badges', () => {
    assert.equal(normalizePlayerName('  Roshan   Yadav '), 'roshan_yadav');

    const tA = createTeam('Warriors', 'ta');
    const tB = createTeam('Titans', 'tb');
    const star = createPlayer('Roshan Yadav', tA.id, true);
    star.runs = 104;
    star.ballsFaced = 50;
    star.fours = 10;
    star.sixes = 6;
    star.oversBowled = 24; // 4 overs
    star.runsConceded = 18;
    star.wickets = 5;
    star.catches = 10;
    tA.players.push(star);

    const opp = createPlayer('Dipak', tB.id, true);
    opp.runs = 49; // BVA: below 50 threshold
    opp.ballsFaced = 30;
    tB.players.push(opp);

    const match: Match = {
      id: 'm-stat-1',
      date: Date.now(),
      status: MatchStatus.COMPLETED,
      totalOvers: 10,
      teamA: tA,
      teamB: tB,
      currentInnings: 2,
      balls: [],
      winningTeamId: tA.id,
    };

    const extracted = extractPlayerStatsFromMatch(match);
    const roshanPerf = extracted.filter((p) => p.playerId_name === 'roshan_yadav');
    const roshanCareer = aggregateCareerStats(roshanPerf);
    assert.equal(roshanCareer.hundreds, 1);
    assert.equal(roshanCareer.fiveFors, 1);
    assert.equal(roshanCareer.bestBowlingWickets, 5);
    assert.equal(roshanCareer.bestBowlingRuns, 18);

    const badges = getPlayerBadges(roshanCareer).map((b) => b.id);
    assert.ok(badges.includes('centurion'));
    assert.ok(badges.includes('five_fer'));
    assert.ok(badges.includes('safe_hands'));

    const dipakPerf = extracted.filter((p) => p.playerId_name === 'dipak');
    const dipakCareer = aggregateCareerStats(dipakPerf);
    assert.equal(dipakCareer.fifties, 0, '49 runs must NOT count as a fifty');
  });
});
