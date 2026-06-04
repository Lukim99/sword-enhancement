import { useState, useCallback } from 'react'
import './App.css'

// ─── Constants ────────────────────────────────────────────
const COSTS = [100, 150, 200, 280, 380, 500, 650, 850, 1100, 1400, 1800, 2300, 3000, 4000, 5000]

// 판매가: 각 레벨 도달 기대비용의 약 80% 수준
// +6부터는 하락/파괴 리스크가 누적되므로 기하급수적으로 상승
const SELL = [0, 80, 250, 480, 850, 1400, 2500, 5000, 10000, 22000, 50000, 110000, 240000, 500000, 1000000, 3000000]

const SWORD_NAMES = [
  '나무 검',
  '구리 단검',
  '세련된 철검',
  '강철 롱소드',
  '아이언 브로드소드',
  '기사의 서약검',
  '매직 룬 소드',
  '왕실 수호기사의 검',
  '다크 블레이드',
  '파멸의 흑검',
  '천사의 성검',
  '레바테인',
  '프로토스 소울',
  '네메시스',
  '엑스칼리버',
  '인피니티 가디언',
]

// [success%, fail%, degrade%, destroy%]  — each row sums to 100
const ENHANCE: [number, number, number, number][] = [
  [90,   10,    0,    0  ], // +0 → +1
  [80,   19,    1,    0  ], // +1 → +2
  [75,   23.5,  1.5,  0  ], // +2 → +3
  [69.5, 27.8,  2.7,  0  ], // +3 → +4
  [60,   35,    5,    0  ], // +4 → +5
  [50,   30,    19,   1  ], // +5 → +6
  [40,   25,    30,   5  ], // +6 → +7
  [33,   20,    35,   12 ], // +7 → +8
  [27,   17,    35,   21 ], // +8 → +9
  [21,   14,    35,   30 ], // +9 → +10
  [16,   11,    35,   38 ], // +10 → +11
  [12,   8,     33,   47 ], // +11 → +12
  [8,    7,     33,   52 ], // +12 → +13
  [5,    5,     32,   58 ], // +13 → +14
  [1,    4,     32,   63 ], // +14 → +15
]

const GLOW_COLORS = [
  '#6b7280', '#9ca3af', '#c0c7d4', '#d1d5db',
  '#4ade80', '#22c55e', '#16a34a',
  '#60a5fa', '#3b82f6', '#2563eb',
  '#a78bfa', '#8b5cf6', '#7c3aed',
  '#fb923c', '#f97316',
  '#ffd700',
]

// ─── Particle positions ───────────────────────────────────
const SUCCESS_PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2
  const d = 62 + (i % 4) * 10
  return { tx: Math.cos(a) * d, ty: Math.sin(a) * d, dl: i * 0.022, sz: 3 + (i % 3) }
})

const DEGRADE_PARTICLES = Array.from({ length: 8 }, (_, i) => {
  const a = ([70, 100, 130, 160, 200, 230, 260, 290][i] * Math.PI) / 180
  const d = 50 + (i % 3) * 10
  return { tx: Math.cos(a) * d, ty: Math.sin(a) * d, dl: i * 0.035, sz: 3 + (i % 2) * 2 }
})

const FAIL_PARTICLES = Array.from({ length: 6 }, (_, i) => {
  const a = ([245, 265, 285, 250, 270, 290][i] * Math.PI) / 180
  return { tx: Math.cos(a) * 36, ty: Math.sin(a) * 36, dl: i * 0.04, sz: 3 }
})

const DESTROY_PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2
  const d = 55 + (i % 5) * 10
  return { tx: Math.cos(a) * d, ty: Math.sin(a) * d, dl: i * 0.014, sz: 2 + (i % 4) }
})

// ─── Types ────────────────────────────────────────────────
type Result = 'success' | 'fail' | 'degrade' | 'destroy'
interface LogItem { id: number; from: number; to: number; result: Result }

// ─── Roll outcome ─────────────────────────────────────────
function rollOutcome(level: number): Result {
  const [s, f, d] = ENHANCE[level]
  const r = Math.random() * 100
  if (r < s)           return 'success'
  if (r < s + f)       return 'fail'
  if (r < s + f + d)   return 'degrade'
  return 'destroy'
}

// ─── SVG Icons ────────────────────────────────────────────
const SwordIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M2 14 L9 7 L11 2 L14 5 L9 7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M7 9 L5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M5 11 L3 13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.5"/>
  </svg>
)

const CoinIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
    <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.4"/>
    <text x="7" y="10.2" textAnchor="middle" fill="currentColor" fontSize="5.8" fontWeight="800">G</text>
  </svg>
)

// ─── Enhancement Particles ────────────────────────────────
function Particles({ result }: { result: Result }) {
  const pts =
    result === 'success' ? SUCCESS_PARTICLES :
    result === 'degrade' ? DEGRADE_PARTICLES :
    result === 'destroy' ? DESTROY_PARTICLES :
    FAIL_PARTICLES

  return (
    <div className={`fx-wrap fx-${result}`} aria-hidden>
      {result === 'success' && (
        <>
          <div className="fx-ring fx-ring-1" />
          <div className="fx-ring fx-ring-2" />
          <div className="fx-flash" />
        </>
      )}
      {result === 'degrade' && <div className="fx-ring fx-ring-danger" />}
      {result === 'destroy' && (
        <>
          <div className="fx-ring fx-ring-destroy-1" />
          <div className="fx-ring fx-ring-destroy-2" />
          <div className="fx-flash fx-flash-destroy" />
        </>
      )}
      {pts.map((p, i) => (
        <div
          key={i}
          className="fx-dot"
          style={{ '--tx': `${p.tx}px`, '--ty': `${p.ty}px`, '--dl': `${p.dl}s`, '--sz': `${p.sz}px` } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

// ─── Coin Rain ────────────────────────────────────────────
// generateCoins를 컴포넌트 외부에 두어 React Compiler 순수성 규칙 준수
function generateCoins(amount: number) {
  const count = Math.min(80, Math.max(8, Math.round(Math.log(amount / 50 + 1) * 11)))
  return Array.from({ length: count }, (_, i) => ({
    id:    i,
    x:     5 + Math.random() * 90,
    delay: Math.random() * 0.55,
    dur:   0.9 + Math.random() * 0.8,
    size:  7 + Math.random() * 12,
    drift: (Math.random() - 0.5) * 110,
  }))
}

function CoinRain({ amount }: { amount: number }) {
  const [coins] = useState(() => generateCoins(amount))
  return (
    <div className="coin-rain" aria-hidden>
      {coins.map(c => (
        <div
          key={c.id}
          className="coin"
          style={{
            '--cx': `${c.x}vw`,
            '--cd': `${c.delay}s`,
            '--cf': `${c.dur}s`,
            '--cs': `${c.size}px`,
            '--dr': `${c.drift}px`,
          } as React.CSSProperties}
        />
      ))}
    </div>
  )
}

// ─── Sprite ───────────────────────────────────────────────
function spriteStyle(level: number): React.CSSProperties {
  const col = level % 4
  const row = Math.floor(level / 4)
  return {
    backgroundImage: 'url(/swords.png)',
    backgroundSize: '400% 400%',
    backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
  }
}

// ─── App ──────────────────────────────────────────────────
export default function App() {
  const [gold, setGold] = useState(1000)
  const [level, setLevel] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [log, setLog] = useState<LogItem[]>([])
  const [logId, setLogId] = useState(0)
  const [sellFx, setSellFx] = useState<{ show: boolean; amount: number }>({ show: false, amount: 0 })

  const isMax = level === 15
  const cost = COSTS[level] ?? 0
  const canEnhance = !isMax && gold >= cost && !busy
  const canSell = level >= 1 && !busy
  const gameOver = !busy && !isMax && gold < cost && level < 1
  const charging = busy && !result

  const [sRate, fRate, dRate, xRate] = ENHANCE[level] ?? [0, 0, 0, 0]
  const glow = GLOW_COLORS[level]

  const enhance = useCallback(() => {
    if (!canEnhance) return
    setBusy(true)
    setGold(g => g - cost)

    setTimeout(() => {
      const res = rollOutcome(level)
      const newLevel =
        res === 'success' ? level + 1 :
        res === 'degrade' ? Math.max(0, level - 1) :
        res === 'destroy' ? 0 :
        level

      setLevel(newLevel)
      setResult(res)
      setLog(prev => [{ id: logId, from: level, to: newLevel, result: res }, ...prev.slice(0, 9)])
      setLogId(n => n + 1)

      setTimeout(() => { setResult(null); setBusy(false) }, 1200)
    }, 420)
  }, [canEnhance, cost, level, logId])

  const sell = useCallback(() => {
    if (!canSell) return
    const price = SELL[level]
    setGold(g => g + price)
    setLevel(0)
    setSellFx({ show: true, amount: price })
    setTimeout(() => setSellFx({ show: false, amount: 0 }), 1900)
  }, [canSell, level])

  const restart = () => {
    setGold(1000); setLevel(0); setResult(null); setBusy(false); setLog([]); setLogId(0)
  }

  const sColor = sRate >= 60 ? '#22c55e' : sRate >= 40 ? '#f59e0b' : '#ef4444'

  return (
    <div className="app">

      {/* ── Header ── */}
      <header className="hdr">
        <div className="hdr-brand">
          <SwordIcon />
          <div>
            <div className="hdr-name">검 키우기</div>
            <div className="hdr-sub">SWORD ENHANCEMENT</div>
          </div>
        </div>
        <div className="hdr-wallet">
          <span className="wallet-label">BALANCE</span>
          <div className="wallet-amt">
            <CoinIcon />
            <span className="wallet-num">{gold.toLocaleString()}</span>
            <span className="wallet-g">G</span>
          </div>
        </div>
      </header>

      {/* ── Display Case ── */}
      <section className="dc">
        <div className="dc-corner dc-tl" /><div className="dc-corner dc-tr" />
        <div className="dc-corner dc-bl" /><div className="dc-corner dc-br" />
        <div className="dc-inner-border" />

        <div className="seg-wrap">
          <div className="seg-track">
            {Array.from({ length: 15 }, (_, i) => (
              <div
                key={i}
                className={`seg ${i < level ? 'seg-on' : ''}`}
                style={i < level ? { '--sc': GLOW_COLORS[i + 1] } as React.CSSProperties : undefined}
              />
            ))}
          </div>
          <div className="seg-ticks">
            <span>+0</span><span>+5</span><span>+10</span><span>+15</span>
          </div>
        </div>

        <div
          className={['stage', result ?? '', charging ? 'charging' : '', isMax ? 'is-max' : ''].filter(Boolean).join(' ')}
          style={{ '--glow': glow } as React.CSSProperties}
        >
          <div className="stage-aura" />
          <div className={`stage-sprite ${level >= 10 ? 'shimmer' : ''}`} style={spriteStyle(level)} />
          {charging && <div className="charging-sweep" />}
          {result && <Particles result={result} />}
          {result && (
            <div className={`result-text result-${result}`}>
              {result === 'success' ? '강화 성공' :
               result === 'destroy' ? '파  괴' :
               result === 'degrade' ? '강화 하락' : '강화 실패'}
            </div>
          )}
        </div>

        <div className="chip" style={{ '--chip': glow } as React.CSSProperties}>
          <div className="chip-body">
            <span className="chip-lv">+{level}</span>
            <span className="chip-tag">LEVEL</span>
          </div>
        </div>

        <div className="sword-name" style={{ color: glow }}>
          {SWORD_NAMES[level]}
        </div>

        {isMax && <div className="max-crown">MAXIMUM ENHANCEMENT</div>}
      </section>

      {/* ── Stats Board ── */}
      {!isMax && !gameOver && (
        <div className="board">
          <div className="board-row">
            <span className="board-key">강화 비용</span>
            <span className="board-val board-gold">{cost.toLocaleString()} G</span>
          </div>
          <div className="board-divider" />

          <div className="prob-grid">
            <div className="prob-cell">
              <span className="prob-key">성공</span>
              <span className="prob-num" style={{ color: sColor }}>{sRate}%</span>
            </div>
            <div className="prob-cell">
              <span className="prob-key">실패</span>
              <span className="prob-num prob-fail">{fRate}%</span>
            </div>
            <div className={`prob-cell ${dRate === 0 ? 'prob-zero' : ''}`}>
              <span className="prob-key">하락</span>
              <span className="prob-num prob-degrade">{dRate}%</span>
            </div>
            <div className={`prob-cell ${xRate === 0 ? 'prob-zero' : ''}`}>
              <span className="prob-key">파괴</span>
              <span className="prob-num prob-destroy">{xRate}%</span>
            </div>
          </div>

          <div className="board-divider" />
          <div className="board-row">
            <span className="board-key">판매 가격</span>
            <span className="board-val board-muted">
              {level >= 1 ? `${SELL[level].toLocaleString()} G` : '판매 불가'}
            </span>
          </div>
        </div>
      )}

      {/* ── Actions ── */}
      <div className="actions">
        {gameOver ? (
          <div className="gameover">
            <p className="gameover-msg">골드가 부족합니다</p>
            <button className="btn btn-restart" onClick={restart}>다시 시작</button>
          </div>
        ) : (
          <>
            <button className="btn btn-enhance" onClick={enhance} disabled={!canEnhance}>
              <span className="btn-title">{isMax ? '최대 강화 달성' : '강 화'}</span>
              {!isMax && <span className="btn-note">{cost.toLocaleString()} G</span>}
            </button>
            <button className="btn btn-sell" onClick={sell} disabled={!canSell}>
              <span className="btn-title">판 매</span>
              <span className="btn-note">
                {canSell ? `${SELL[level].toLocaleString()} G 획득` : '+1 이상부터 가능'}
              </span>
            </button>
          </>
        )}
      </div>

      {!gameOver && (
        <button className="btn-reset" onClick={restart}>처음부터</button>
      )}

      {/* ── Log ── */}
      {log.length > 0 && (
        <div className="log">
          <div className="log-hdr">
            <div className="log-hdr-line" />
            <span>강화 기록</span>
            <div className="log-hdr-line" />
          </div>
          {log.map(item => (
            <div key={item.id} className={`log-row log-${item.result}`}>
              <span className="log-range">+{item.from} → +{item.to}</span>
              <span className={`log-badge badge-${item.result}`}>
                {item.result === 'success' ? '성공' :
                 item.result === 'destroy' ? '파괴' :
                 item.result === 'degrade' ? '하락' : '실패'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* ── Sell FX overlay ── */}
      {sellFx.show && (
        <>
          <CoinRain amount={sellFx.amount} />
          <div className="sell-fx" aria-live="polite">
            <div className="sell-fx-amount">+{sellFx.amount.toLocaleString()} G</div>
            <div className="sell-fx-label">골드 획득</div>
          </div>
        </>
      )}
    </div>
  )
}
