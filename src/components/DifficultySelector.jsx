const LEVELS = [
  {
    id:          'beginner',
    label:       'Beginner',
    emoji:       '🌱',
    description: 'Simple words, one idea, everyday examples',
    color:       'var(--green)',
    paleBg:      'var(--green-pale)',
    border:      '#b8dfc8',
  },
  {
    id:          'intermediate',
    label:       'Intermediate',
    emoji:       '📘',
    description: 'Standard terms, cause-and-effect, real-world links',
    color:       'var(--blue)',
    paleBg:      'var(--blue-pale)',
    border:      '#c0d4ee',
  },
  {
    id:          'advanced',
    label:       'Advanced',
    emoji:       '🎓',
    description: 'Technical vocab, nuance, exceptions, deep analysis',
    color:       'var(--accent)',
    paleBg:      'var(--accent-pale)',
    border:      '#f5c6a0',
  },
]

export default function DifficultySelector({ value, onChange }) {
  const active = LEVELS.find(l => l.id === value) || LEVELS[0]

  return (
    <div>
      {/* Pill row */}
      <div style={{
        display: 'flex',
        background: 'var(--paper-2)',
        borderRadius: 'var(--radius-sm)',
        padding: '3px',
        gap: '2px',
        border: '1px solid var(--paper-3)',
        width: 'fit-content',
      }}>
        {LEVELS.map(level => {
          const isActive = value === level.id
          return (
            <button
              key={level.id}
              onClick={() => onChange(level.id)}
              title={level.description}
              style={{
                display:       'inline-flex',
                alignItems:    'center',
                gap:           '.3rem',
                fontFamily:    'var(--font-display)',
                fontWeight:    700,
                fontSize:      '.72rem',
                letterSpacing: '.04em',
                textTransform: 'uppercase',
                padding:       '.32rem .75rem',
                borderRadius:  '4px',
                border:        'none',
                cursor:        'pointer',
                transition:    'all .15s',
                background:    isActive ? '#fff'          : 'transparent',
                color:         isActive ? level.color     : 'var(--ink-3)',
                boxShadow:     isActive ? 'var(--shadow-sm)' : 'none',
              }}
            >
              <span>{level.emoji}</span>
              {level.label}
            </button>
          )
        })}
      </div>

      {/* Active level description */}
      <div style={{
        marginTop: '.45rem',
        fontSize:  '.72rem',
        color:     active.color,
        fontWeight: 500,
        display:   'flex',
        alignItems: 'center',
        gap:       '.35rem',
        padding:   '.25rem .5rem',
        background: active.paleBg,
        border:    `1px solid ${active.border}`,
        borderRadius: 'var(--radius-sm)',
        width:     'fit-content',
      }}>
        <span>{active.emoji}</span>
        {active.description}
      </div>
    </div>
  )
}
