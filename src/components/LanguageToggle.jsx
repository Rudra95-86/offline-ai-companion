const LANGUAGES = [
  { code: 'english',  label: 'English' },
  { code: 'hindi',    label: 'हिंदी' },
  { code: 'gujarati', label: 'ગુજરાતી' },
]

export default function LanguageToggle({ value, onChange }) {
  return (
    <div className="lang-toggle" role="group" aria-label="Select response language">
      {LANGUAGES.map((lang) => (
        <button
          key={lang.code}
          className={`lang-btn${value === lang.code ? ' active' : ''}`}
          onClick={() => onChange(lang.code)}
          aria-pressed={value === lang.code}
        >
          {lang.label}
        </button>
      ))}
    </div>
  )
}
