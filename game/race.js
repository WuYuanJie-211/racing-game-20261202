/* Thunder Basin 8 — race.js
   Lap counting, positions, messages, finish. A lap only counts when the
   car crosses the real checkered strip at s=0 (wrap from high s to low
   s while moving forward). Third crossing ends the race. */
'use strict';

TB.updateRace = function (dt) {
  var L = TB.track.length;
  /* Rank FIRST, on pre-crossing progress: a car that wraps past s=0
     this step would otherwise rank last for the rest of the race. */
  var order = TB.cars.slice().sort(function (a, b) { return b.progress - a.progress; });
  for (var j = 0; j < order.length; j++) order[j].rank = j + 1;
  TB.playerRank = TB.player.rank;
  for (var i = 0; i < TB.cars.length; i++) {
    var c = TB.cars[i];
    /* finish-line crossing: s wrapped forward past 0 */
    if (c.prevS != null) {
      var ds = c.s - c.prevS;
      if (ds < -L * 0.5 && c.v > 0) {
        TB.onCrossing(c);
      }
    }
    c.prevS = c.s;
  }
  /* countdown beeps */
  if (TB.state === 'countdown') {
    var n = Math.ceil(TB.countdown);
    if (n !== TB.lastCount) { TB.lastCount = n; if (n > 0) TB.audio.beep(440, 0.12); }
  }
  /* final-lap banner once */
  if (TB.player.lap === TB.TOTAL_LAPS && !TB.finalLapShown) {
    TB.finalLapShown = true;
    TB.showMessage('FINAL LAP', 'P' + TB.playerRank + ' — one to pass', 1.4, TB.C.magenta);
    TB.audio.beep(660, 0.15);
  }
  /* live race audio */
  TB.audio.engine(TB.player.v, TB.player.drift, TB.player.offTrack);
};

TB.onCrossing = function (c) {
  var lapTime = TB.raceTime - c.lapStart;
  if (lapTime < 5) return;               /* ignore grid-placement wraps */
  c.lapTimes.push(lapTime);
  if (c.isPlayer) TB.lapTimes.push(lapTime);
  if (c.bestLap == null || lapTime < c.bestLap) c.bestLap = lapTime;
  c.lapStart = TB.raceTime;
  if (c.lap >= TB.TOTAL_LAPS) {
    if (c.isPlayer) {
      var rank = c.rank;
      var laps = c.lapTimes.slice();
      var total = TB.raceTime;
      TB.finishRace(rank, laps, total, c.bestLap);
    } else {
      c.finished = true; c.finishTime = TB.raceTime;
    }
    return;
  }
  c.lap++;
  if (c.isPlayer) {
    if (c.lap === TB.TOTAL_LAPS) {
      TB.showMessage('FINAL LAP', 'P' + c.rank + ' — one to pass', 1.4, TB.C.magenta);
      TB.finalLapShown = true;
    } else {
      TB.showMessage('LAP ' + c.lap + '  ' + TB.fmtTime(lapTime), '', 1.4, TB.C.cream);
    }
    TB.audio.beep(990, 0.12);
  }
};

TB.finishRace = function (rank, laps, total, best) {
  TB.state = 'finished';
  TB.finishedRank = rank;
  TB.player.bestLap = best;
  TB.results = { rank: rank, laps: laps, total: total, best: best };
  TB.flash = 0.35;
  TB.audio.fanfare();
  TB.showMessage('', '', 0, TB.C.cream);
};
