import { missions } from './street.js'
export function diagram(canvas, run) {
  const p = run.player,
    goal = missions[run.stage],
    c = canvas.getContext('2d')
  const unit = 7.6
  c.translate(canvas.width / 2, canvas.height / 2 + 4 * unit)
  c.scale(unit, unit)
  c.fillStyle = '#0b151b'
  c.fillRect(-54, -50, 108, 97)
  c.lineWidth = 0.1
  c.strokeStyle = '#162630'
  for (let i = -50; i <= 50; i += 5) {
    c.beginPath()
    c.moveTo(i, -50)
    c.lineTo(i, 50)
    c.moveTo(-55, i)
    c.lineTo(55, i)
    c.stroke()
  }
  c.fillStyle = '#293940'
  c.fillRect(-11, -44, 22, 80)
  c.fillRect(-42, -9, 84, 18)
  c.fillStyle = '#35454b'
  c.fillRect(-7, -44, 14, 80)
  c.fillRect(-42, -6.8, 84, 13.6)
  c.fillStyle = '#182126'
  for (const [l, f, r, b, h] of run.map.rects) if (h < 25) c.fillRect(l, f, r - l, b - f)
  c.lineWidth = 0.16
  c.strokeStyle = '#889698'
  c.setLineDash([2, 1])
  c.beginPath()
  c.moveTo(0, -43)
  c.lineTo(0, 35)
  c.moveTo(-41, 0)
  c.lineTo(41, 0)
  c.stroke()
  c.strokeStyle = '#ef7656'
  c.lineWidth = 0.48
  for (const sign of [-1, 1]) {
    c.beginPath()
    c.moveTo(-11, sign === 1 ? 35 : -43)
    c.lineTo(11, sign === 1 ? 35 : -43)
    c.stroke()
    c.beginPath()
    c.moveTo(sign * 41, 9)
    c.lineTo(sign * 41, -9)
    c.stroke()
  }
  c.setLineDash([])
  c.font = 'bold 3.9px monospace'
  c.textAlign = 'center'
  const label = (s, x, z, stage) => {
    c.fillStyle = stage ? '#ffd389' : '#9fafb3'
    c.fillText(s, x, z)
  }
  label('PHARMACY', -27, -20, !run.duel && run.stage === 0)
  label('GENERATOR', 29, 14, run.stage === 1)
  label('EVAC', -35, -15, run.stage > 1)
  label('N', 42, -35)
  c.fillStyle = '#b6cece'
  c.beginPath()
  c.moveTo(42, -42)
  c.lineTo(40.6, -39)
  c.lineTo(43.4, -39)
  c.fill()
  for (const [x, z] of [
    [-9.55, -18],
    [29, 4],
    [-29, -4],
    [-35.1, 0],
  ]) {
    c.strokeStyle = '#c7cecc'
    c.lineWidth = 0.3
    c.strokeRect(x - 0.85, z - 0.85, 1.7, 1.7)
  }
  for (const item of run.city.pickups)
    if (item.g.visible) {
      c.fillStyle = item.type ? '#65dcb3' : '#999fa6'
      c.fillRect(item.x - 0.55, item.z - 0.55, 1.1, 1.1)
    }
  c.save()
  if (!run.duel) {
    c.translate(goal.x, goal.z)
    c.rotate(Math.PI / 4)
    c.strokeStyle = '#ffcf65'
    c.fillStyle = '#ffc00048'
    c.lineWidth = 0.6
    if (run.stage === 3) {
      c.beginPath()
      c.arc(0, 0, 9, 0, 2 * Math.PI)
      c.fill()
      c.stroke()
    }
    c.fillRect(-2, -2, 4, 4)
    c.strokeRect(-2, -2, 4, 4)
  }
  c.restore()
  const boss = run.boss.enemy
  if (boss && !boss.dead) {
    const { x, z } = boss.root.position
    c.fillStyle = '#ff5944'
    c.strokeStyle = '#ff9486'
    c.lineWidth = 0.25
    c.beginPath()
    c.arc(x, z, 1.2, 0, Math.PI * 2)
    c.fill()
    c.beginPath()
    c.arc(x, z, 1.9, 0, Math.PI * 2)
    c.stroke()
  }
  c.translate(p.x, p.z)
  c.rotate(-run.yaw)
  c.fillStyle = '#78e8ff40'
  c.beginPath()
  c.moveTo(0, 0)
  c.arc(0, 0, 10, -2.25, -0.89)
  c.closePath()
  c.fill()
  c.fillStyle = '#93edff'
  c.strokeStyle = '#081e26'
  c.lineWidth = 0.3
  c.beginPath()
  c.moveTo(0, -2.5)
  c.lineTo(1.85, 1.75)
  c.lineTo(0, 0.92)
  c.lineTo(-1.85, 1.75)
  c.closePath()
  c.fill()
  c.stroke()
}
