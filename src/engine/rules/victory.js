// 胜负判定规则（阶段 2.1 引擎内核）。
// 胜负统一按「存活阵营数 < 2」判定：FFA 下每球独立阵营，
// 存活阵营数 < 2 与存活球数 < 2 完全等价（团队模式下自动兼容多球同阵营）。

/**
 * 评估当前对局是否应终局。
 * @returns {{ ended: boolean, winnerFactionId: string|null, winnerBallId: number|null, isDraw: boolean }}
 *   ended=false 时其余字段无意义（返回 null）。
 */
export function evaluateVictory(state) {
  const aliveBalls = state.balls.filter((ball) => ball.alive && ball.hp > 0);
  const factions = [...new Set(aliveBalls.map((ball) => ball.factionId))];
  if (factions.length >= 2) {
    return { ended: false, winnerFactionId: null, winnerBallId: null, isDraw: false };
  }
  if (aliveBalls.length === 1) {
    const winner = aliveBalls[0];
    return {
      ended: true,
      winnerFactionId: winner.factionId,
      winnerBallId: winner.id,
      isDraw: false,
    };
  }
  // 全灭平局；或（未来团队模式）同阵营多球存活——此时仍按该阵营获胜。
  if (aliveBalls.length > 1) {
    return {
      ended: true,
      winnerFactionId: aliveBalls[0].factionId,
      winnerBallId: null,
      isDraw: false,
    };
  }
  return { ended: true, winnerFactionId: null, winnerBallId: null, isDraw: true };
}
