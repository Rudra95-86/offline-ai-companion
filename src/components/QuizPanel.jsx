import { useState, useEffect } from 'react'
import ListenButton from './ListenButton'

function QuizQuestion({ question, revealed, onAnswer, userAnswer, language }) {
  return (
    <div className="quiz-question">
      <div className="quiz-question-header">
        <span>Question {question.question_number}</span>
        {revealed && (
          <ListenButton
            text={`${question.question}. The correct answer is ${question.correct_answer}: ${
              question.options.find(o => o.label === question.correct_answer)?.text || ''
            }. ${question.explanation}`}
            language={language}
            label="Listen"
            size="sm"
          />
        )}
      </div>
      <div className="quiz-question-text">
        <div style={{ display:'flex', alignItems:'flex-start', gap:'.6rem', justifyContent:'space-between' }}>
          <span>{question.question}</span>
          {!revealed && (
            <ListenButton text={question.question} language={language} label="Listen" size="sm" />
          )}
        </div>
      </div>
      <div className="quiz-options">
        {question.options.map((opt) => {
          let cls = 'quiz-option'
          if (revealed) {
            cls += ' disabled'
            if (opt.label === question.correct_answer) cls += ' correct'
            else if (opt.label === userAnswer && userAnswer !== question.correct_answer) cls += ' wrong'
          }
          return (
            <button key={opt.label} className={cls}
              onClick={() => !revealed && onAnswer(question.question_number, opt.label)}
              disabled={revealed}>
              <span className="option-label">{opt.label}</span>
              <span>{opt.text}</span>
            </button>
          )
        })}
      </div>
      {revealed && question.explanation && (
        <div className="quiz-explanation">
          <strong>✓ Answer:</strong> {question.explanation}
        </div>
      )}
    </div>
  )
}

export default function QuizPanel({ questions, loading, error, onScored, language = 'english' }) {
  const [answers,  setAnswers]  = useState({})
  const [revealed, setRevealed] = useState(false)
  const [score,    setScore]    = useState(null)

  useEffect(() => {
    setAnswers({}); setRevealed(false); setScore(null)
  }, [questions])

  if (loading) return (
    <div className="loading-state"><span className="spinner dark"/><span>Generating quiz…</span></div>
  )
  if (error) return <div className="status-bar error">⚠ {error}</div>
  if (!questions || questions.length === 0) return (
    <div className="empty-state">
      <div className="empty-state-icon">❓</div>
      <div className="empty-state-text">Click <strong>Generate Quiz</strong> to create questions.</div>
    </div>
  )

  const handleReveal = () => {
    const correct = questions.filter(q => answers[q.question_number] === q.correct_answer).length
    setScore(correct); setRevealed(true)
    if (onScored) onScored(correct, questions.length)
  }

  const allAnswered = questions.every(q => answers[q.question_number])

  return (
    <div>
      {revealed && score !== null && (
        <div className="quiz-score-bar">
          <span>Your score</span>
          <div style={{ display:'flex', alignItems:'center', gap:'.75rem' }}>
            <span>{score} / {questions.length} correct</span>
            <ListenButton
              text={`You scored ${score} out of ${questions.length} questions correctly.`}
              language={language}
              label="Listen"
              variant="pill"
              size="sm"
            />
          </div>
        </div>
      )}
      <div className="quiz-list">
        {questions.map(q => (
          <QuizQuestion key={q.question_number} question={q} revealed={revealed}
            onAnswer={(qNum, label) => setAnswers(prev => ({ ...prev, [qNum]: label }))}
            userAnswer={answers[q.question_number]}
            language={language}
          />
        ))}
      </div>
      {!revealed && (
        <div className="btn-row" style={{ marginTop:'1.25rem' }}>
          <button className="btn btn-secondary" disabled={!allAnswered} onClick={handleReveal}>
            {allAnswered ? 'Show answers' : `Answer all ${questions.length} questions first`}
          </button>
        </div>
      )}
    </div>
  )
}
