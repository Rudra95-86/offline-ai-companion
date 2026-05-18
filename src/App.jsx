import { useState, useEffect, useCallback } from 'react'
import ImageUploader      from './components/ImageUploader'
import PDFUploader        from './components/PDFUploader'
import VoiceInput         from './components/VoiceInput'
import TextDisplay        from './components/TextDisplay'
import ExplanationPanel   from './components/ExplanationPanel'
import QuizPanel          from './components/QuizPanel'
import FlashcardDeck      from './components/FlashcardDeck'
import LanguageToggle     from './components/LanguageToggle'
import DifficultySelector from './components/DifficultySelector'
import DarkModeToggle     from './components/DarkModeToggle'
import ProgressDashboard  from './components/ProgressDashboard'
import SessionSidebar     from './components/SessionSidebar'
import PWAInstallPrompt   from './components/PWAInstallPrompt'
import OfflineBanner      from './components/OfflineBanner'
import {
  uploadImage, explainText, generateQuiz, generateFlashcards,
  checkHealth, saveSession, saveQuizResult, fetchSessionDetail,
} from './services/api'

const TOPIC_KEYWORDS = {
  'Science':     ['photosynthesis','cell','atom','molecule','energy','force','gravity','chemical','biology','physics','oxygen','carbon'],
  'Mathematics': ['equation','theorem','algebra','geometry','calculus','fraction','integer','prime','angle','triangle','probability'],
  'History':     ['war','empire','revolution','century','ancient','civilization','king','queen','battle','colony','treaty'],
  'Geography':   ['continent','country','capital','mountain','river','climate','population','latitude','longitude','ocean'],
  'English':     ['poem','prose','grammar','noun','verb','adjective','metaphor','simile','sentence','paragraph','author'],
}
function guessTopic(text) {
  const lower = text.toLowerCase()
  let best = 'General', bestCount = 0
  for (const [topic, kws] of Object.entries(TOPIC_KEYWORDS)) {
    const count = kws.filter(k => lower.includes(k)).length
    if (count > bestCount) { bestCount = count; best = topic }
  }
  return best
}

function StatusDot({ online }) {
  return (
    <span style={{ display:'inline-flex',alignItems:'center',gap:'.35rem',fontSize:'.7rem',fontWeight:500,color:online?'#4caf50':'#e05252' }}>
      <span style={{ width:7,height:7,borderRadius:'50%',background:online?'#4caf50':'#e05252',boxShadow:online?'0 0 0 2px rgba(76,175,80,.25)':'none' }}/>
      {online ? 'Backend online' : 'Backend offline'}
    </span>
  )
}
function SavedBadge({ show }) {
  if (!show) return null
  return <span style={{ fontSize:'.72rem',color:'var(--green)',fontWeight:600,display:'inline-flex',alignItems:'center',gap:'.25rem',animation:'fadeSlideUp .3s ease' }}>✓ Saved</span>
}
function EditTextModal({ text, onSave, onClose }) {
  const [value, setValue] = useState(text)
  return (
    <div style={{ position:'fixed',inset:0,background:'rgba(26,20,16,.55)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200,padding:'1rem' }}>
      <div style={{ background:'#fff',borderRadius:'16px',padding:'1.5rem',width:'100%',maxWidth:'560px',boxShadow:'0 20px 60px rgba(0,0,0,.2)' }}>
        <div style={{ fontFamily:'var(--font-display)',fontWeight:700,marginBottom:'1rem' }}>Edit text</div>
        <textarea value={value} onChange={e=>setValue(e.target.value)}
          style={{ width:'100%',height:'260px',padding:'.875rem',border:'1.5px solid var(--paper-3)',borderRadius:'8px',fontFamily:'var(--font-body)',fontSize:'.875rem',lineHeight:1.7,resize:'vertical',outline:'none',background:'var(--paper)' }}/>
        <div className="btn-row" style={{ justifyContent:'flex-end' }}>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={()=>onSave(value)}>Save changes</button>
        </div>
      </div>
    </div>
  )
}

const DIFF_BADGE = {
  beginner:     { emoji:'🌱', color:'var(--green)',  bg:'var(--green-pale)' },
  intermediate: { emoji:'📘', color:'var(--blue)',   bg:'var(--blue-pale)'  },
  advanced:     { emoji:'🎓', color:'var(--accent)', bg:'var(--accent-pale)'},
}
function DifficultyBadge({ difficulty }) {
  const d = DIFF_BADGE[difficulty] || DIFF_BADGE.beginner
  return (
    <span style={{ fontSize:'.68rem',fontWeight:700,letterSpacing:'.05em',textTransform:'uppercase',
      padding:'2px 8px',borderRadius:'99px',background:d.bg,color:d.color,flexShrink:0 }}>
      {d.emoji} {difficulty}
    </span>
  )
}

function MainTabBar({ active, onChange }) {
  return (
    <div style={{ display:'flex',gap:'4px',borderBottom:'2px solid var(--paper-3)' }}>
      {[{ id:'study', label:'📖 Study' },{ id:'progress', label:'📊 Progress' }].map(t=>(
        <button key={t.id} onClick={()=>onChange(t.id)}
          style={{ fontFamily:'var(--font-display)',fontWeight:700,fontSize:'.82rem',letterSpacing:'.03em',textTransform:'uppercase',padding:'.65rem 1.2rem',border:'none',borderBottom:active===t.id?'2px solid var(--accent)':'2px solid transparent',marginBottom:'-2px',background:'transparent',color:active===t.id?'var(--accent)':'var(--ink-3)',cursor:'pointer',transition:'all .15s' }}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
function SourceTabBar({ active, onChange }) {
  return (
    <div style={{ display:'flex',gap:'4px',marginBottom:'1.25rem' }}>
      {[{ id:'image', label:'📷 Image' },{ id:'pdf', label:'📄 PDF' },{ id:'voice', label:'🎤 Voice' }].map(t=>(
        <button key={t.id} onClick={()=>onChange(t.id)}
          style={{ fontFamily:'var(--font-display)',fontWeight:700,fontSize:'.78rem',letterSpacing:'.02em',textTransform:'uppercase',padding:'.45rem 1rem',border:'1.5px solid',borderColor:active===t.id?'var(--ink)':'var(--paper-3)',borderRadius:'6px',background:active===t.id?'var(--ink)':'transparent',color:active===t.id?'#fff':'var(--ink-3)',cursor:'pointer',transition:'all .15s' }}>
          {t.label}
        </button>
      ))}
    </div>
  )
}
function HistoryBtn({ onClick, count }) {
  return (
    <button onClick={onClick} title="Session history"
      style={{ display:'inline-flex',alignItems:'center',gap:'.4rem',fontFamily:'var(--font-display)',fontWeight:700,fontSize:'.72rem',letterSpacing:'.04em',textTransform:'uppercase',padding:'.35rem .8rem',background:'rgba(255,255,255,.1)',color:'#fff',border:'1px solid rgba(255,255,255,.2)',borderRadius:'var(--radius-sm)',cursor:'pointer',transition:'all var(--transition)' }}>
      🕐 History
      {count>0&&<span style={{ background:'var(--accent)',color:'#fff',borderRadius:'99px',padding:'0 5px',fontSize:'.65rem',fontWeight:800,lineHeight:'16px',display:'inline-block',minWidth:16,textAlign:'center' }}>{count>99?'99+':count}</span>}
    </button>
  )
}
function RestoreToast({ session, onDismiss }) {
  useEffect(()=>{ const id=setTimeout(onDismiss,4000); return ()=>clearTimeout(id) },[onDismiss])
  return (
    <div style={{ position:'fixed',bottom:'1.5rem',left:'50%',transform:'translateX(-50%)',background:'var(--ink)',color:'#fff',padding:'.65rem 1.25rem',borderRadius:'99px',fontSize:'.8rem',fontWeight:500,boxShadow:'var(--shadow-lg)',display:'flex',alignItems:'center',gap:'.6rem',zIndex:300,animation:'fadeSlideUp .3s ease',whiteSpace:'nowrap' }}>
      <span>✓</span><span>Restored: <strong>{session.topic}</strong></span>
      <button onClick={onDismiss} style={{ background:'rgba(255,255,255,.15)',border:'none',color:'#fff',borderRadius:'99px',padding:'1px 8px',cursor:'pointer',fontSize:'.75rem' }}>✕</button>
    </div>
  )
}

export default function App() {
  const [mainTab, setMainTab]         = useState('study')
  const [sourceTab, setSourceTab]     = useState('image')
  const [language, setLanguage]       = useState('english')
  const [difficulty, setDifficulty]   = useState('beginner')
  const [backendOnline, setBackendOnline] = useState(null)

  // Sidebar
  const [sidebarOpen, setSidebarOpen]         = useState(false)
  const [activeSessionId, setActiveSessionId] = useState(null)
  const [restoreToast, setRestoreToast]       = useState(null)
  const [sessionCount, setSessionCount]       = useState(0)
  const [restoringId, setRestoringId]         = useState(null)

  // Text
  const [extractedText, setExtractedText] = useState('')
  const [wordCount, setWordCount]         = useState(0)
  const [textSource, setTextSource]       = useState('')
  const [showEditModal, setShowEditModal] = useState(false)

  // OCR
  const [ocrLoading, setOcrLoading]           = useState(false)
  const [ocrError, setOcrError]               = useState(null)
  const [handwritingMode, setHandwritingMode] = useState(false)
  const [ocrConfidence, setOcrConfidence]     = useState(null)
  const [ocrConfLabel, setOcrConfLabel]       = useState(null)
  const [ocrEngine, setOcrEngine]             = useState('')

  // Explain
  const [explainLoading, setExplainLoading] = useState(false)
  const [explainError, setExplainError]     = useState(null)
  const [explanation, setExplanation]       = useState('')

  // Quiz
  const [quizLoading, setQuizLoading]   = useState(false)
  const [quizError, setQuizError]       = useState(null)
  const [questions, setQuestions]       = useState(null)
  const [numQuestions, setNumQuestions] = useState(3)

  // Flashcards
  const [cardsLoading, setCardsLoading] = useState(false)
  const [cardsError, setCardsError]     = useState(null)
  const [flashcards, setFlashcards]     = useState(null)
  const [numCards, setNumCards]         = useState(6)

  // Progress
  const [currentSessionId, setCurrentSessionId] = useState(null)
  const [sessionSaved, setSessionSaved]          = useState(false)
  const [quizSaved, setQuizSaved]                = useState(false)

  useEffect(()=>{
    const ping=async()=>setBackendOnline(await checkHealth())
    ping(); const id=setInterval(ping,10000); return ()=>clearInterval(id)
  },[])

  useEffect(()=>{
    async function loadCount() {
      try { const { fetchHistory }=await import('./services/api'); const r=await fetchHistory(1); setSessionCount(r.total||0) }
      catch(_){}
    }
    loadCount()
  },[currentSessionId])

  const resetResults = () => {
    setExplanation(''); setQuestions(null); setFlashcards(null)
    setCurrentSessionId(null); setSessionSaved(false); setQuizSaved(false)
    setExplainError(null); setQuizError(null); setCardsError(null)
  }

  // ── Image OCR ─────────────────────────────────────────────────────────────────
  const handleImageSelected = useCallback(async(file)=>{
    setExtractedText(''); setWordCount(0); setOcrError(null); setTextSource('')
    setOcrConfidence(null); setOcrConfLabel(null); setOcrEngine('')
    resetResults(); setActiveSessionId(null)
    if(!file) return
    setOcrLoading(true)
    try {
      const res=await uploadImage(file, handwritingMode)
      if(!res.success||!res.extracted_text) {
        setOcrError(res.error||'No text found.')
      } else {
        setExtractedText(res.extracted_text)
        setWordCount(res.word_count)
        setTextSource(handwritingMode ? 'Image (handwriting)' : 'Image')
        setOcrConfidence(res.confidence ?? null)
        setOcrConfLabel(res.confidence_label ?? null)
        setOcrEngine(res.engine ?? '')
      }
    } catch(e){ setOcrError(e.message) }
    finally{ setOcrLoading(false) }
  },[handwritingMode])

  // ── PDF ───────────────────────────────────────────────────────────────────────
  const handlePDFPage = useCallback((pageData)=>{
    resetResults(); setActiveSessionId(null)
    if(!pageData){ setExtractedText(''); setWordCount(0); setTextSource(''); return }
    setExtractedText(pageData.text); setWordCount(pageData.wordCount)
    setTextSource(`Page ${pageData.pageNumber}${pageData.pdfTitle?` — ${pageData.pdfTitle}`:''}`)
  },[])

  // ── Voice transcript ──────────────────────────────────────────────────────────
  const handleTranscript = useCallback((text)=>{
    resetResults(); setActiveSessionId(null)
    setExtractedText(text)
    setWordCount(text.trim().split(/\s+/).filter(Boolean).length)
    setTextSource('Voice')
  },[])

  // ── Restore session ───────────────────────────────────────────────────────────
  const handleSelectSession = useCallback(async(session)=>{
    setSidebarOpen(false); setRestoringId(session.id)
    try {
      const detail=await fetchSessionDetail(session.id)
      setExtractedText(detail.extracted_text||''); setWordCount(detail.word_count||0)
      setExplanation(detail.explanation||''); setLanguage(detail.language||'english')
      setTextSource(`Restored: ${detail.topic}`); setQuestions(null); setFlashcards(null)
      setCurrentSessionId(detail.id); setActiveSessionId(detail.id)
      setMainTab('study'); setRestoreToast(session)
      window.scrollTo({top:0,behavior:'smooth'})
    } catch(e){ alert('Could not restore session: '+e.message) }
    finally{ setRestoringId(null) }
  },[])

  // ── Explain ───────────────────────────────────────────────────────────────────
  const handleExplain=async()=>{
    if(!extractedText.trim()) return
    setExplainLoading(true); setExplainError(null); setExplanation(''); setSessionSaved(false)
    try {
      const res=await explainText(extractedText,language,difficulty)
      setExplanation(res.explanation)
      try {
        const saved=await saveSession({ topic:guessTopic(extractedText),extractedText,explanation:res.explanation,language,wordCount })
        setCurrentSessionId(saved.session_id); setActiveSessionId(saved.session_id)
        setSessionSaved(true); setTimeout(()=>setSessionSaved(false),3000)
      } catch(_){}
    } catch(e){ setExplainError(e.message) }
    finally{ setExplainLoading(false) }
  }

  // ── Quiz ──────────────────────────────────────────────────────────────────────
  const handleQuiz=async()=>{
    if(!extractedText.trim()) return
    setQuizLoading(true); setQuizError(null); setQuestions(null); setQuizSaved(false)
    try{ const res=await generateQuiz(extractedText,numQuestions,language,difficulty); setQuestions(res.questions) }
    catch(e){ setQuizError(e.message) }
    finally{ setQuizLoading(false) }
  }

  // ── Flashcards ────────────────────────────────────────────────────────────────
  const handleFlashcards=async()=>{
    if(!extractedText.trim()) return
    setCardsLoading(true); setCardsError(null); setFlashcards(null)
    try{ const res=await generateFlashcards(extractedText,numCards,language,difficulty); setFlashcards(res.flashcards) }
    catch(e){ setCardsError(e.message) }
    finally{ setCardsLoading(false) }
  }

  const handleQuizScored=useCallback(async(correct,total)=>{
    if(!currentSessionId||quizSaved) return
    try { await saveQuizResult({sessionId:currentSessionId,totalQuestions:total,correct,language}); setQuizSaved(true); setTimeout(()=>setQuizSaved(false),3000) }
    catch(_){}
  },[currentSessionId,language,quizSaved])

  const handleSaveEdit=(newText)=>{
    setExtractedText(newText); setWordCount(newText.trim().split(/\s+/).filter(Boolean).length)
    setShowEditModal(false); resetResults()
  }

  const hasText=extractedText.trim().length>0
  const canAct=hasText&&!ocrLoading
  const actionBusy=explainLoading||quizLoading||cardsLoading
  const stepBase=3+(explanation?1:0)+(flashcards?1:0)

  return (
    <div className="app-shell">
      <SessionSidebar isOpen={sidebarOpen} onClose={()=>setSidebarOpen(false)} activeSessionId={activeSessionId} onSelectSession={handleSelectSession}/>

      <header className="app-header">
        <div style={{ display:'flex',alignItems:'center',gap:'.75rem' }}>
          <HistoryBtn onClick={()=>setSidebarOpen(true)} count={sessionCount}/>
          <div className="app-header-brand"><span className="brand-dot"/>AI Learning Companion</div>
        </div>
        <div style={{ display:'flex',alignItems:'center',gap:'.75rem' }}>
          {backendOnline!==null&&<StatusDot online={backendOnline}/>}
          <DarkModeToggle />
          <span className="offline-badge">● Offline</span>
        </div>
      </header>

      {restoringId&&(
        <div style={{ position:'fixed',inset:0,background:'rgba(26,20,16,.25)',zIndex:150,display:'flex',alignItems:'center',justifyContent:'center' }}>
          <div style={{ background:'#fff',borderRadius:'var(--radius-lg)',padding:'1.5rem 2rem',display:'flex',alignItems:'center',gap:'1rem',boxShadow:'var(--shadow-lg)' }}>
            <span className="spinner dark"/><span style={{ fontFamily:'var(--font-display)',fontWeight:600 }}>Restoring session…</span>
          </div>
        </div>
      )}

      <main className="app-main">
        {backendOnline===false&&(
          <div className="status-bar error">⚠ Backend not running — <code style={{ marginLeft:'.4rem' }}>uvicorn main:app --reload</code></div>
        )}

        <MainTabBar active={mainTab} onChange={setMainTab}/>

        {mainTab==='study'&&(
          <div style={{ display:'flex',flexDirection:'column',gap:'2rem',marginTop:'1.5rem' }}>

            {/* Restored banner */}
            {activeSessionId&&textSource.startsWith('Restored')&&(
              <div className="status-bar info" style={{ gap:'.75rem' }}>
                <span>📂</span><span>Viewing: <strong>{textSource.replace('Restored: ','')}</strong></span>
                <button className="btn btn-ghost" style={{ marginLeft:'auto',padding:'.2rem .6rem',fontSize:'.72rem' }}
                  onClick={()=>{ setActiveSessionId(null); setTextSource(''); resetResults(); setExtractedText(''); setWordCount(0) }}>
                  Start fresh
                </button>
              </div>
            )}

            {/* Step 1 */}
            <div className="card">
              <div className="card-title"><span className="step-num">1</span>Upload Study Material</div>
              <SourceTabBar active={sourceTab} onChange={t=>{
                setSourceTab(t); setExtractedText(''); setWordCount(0); setTextSource(''); resetResults(); setActiveSessionId(null)
              }}/>

              {sourceTab==='image'&&(
                <>
                  <ImageUploader
                    onImageSelected={handleImageSelected}
                    disabled={ocrLoading}
                    handwritingMode={handwritingMode}
                    onHandwritingModeChange={setHandwritingMode}
                    ocrConfidence={ocrConfidence}
                    ocrConfidenceLabel={ocrConfLabel}
                    ocrEngine={ocrEngine}
                  />
                  {ocrLoading&&<div className="loading-state" style={{ marginTop:'1rem' }}><span className="spinner dark"/><span>{handwritingMode?'Processing handwriting…':'Extracting text…'}</span></div>}
                  {ocrError&&!ocrLoading&&<div className="status-bar error" style={{ marginTop:'1rem' }}>⚠ {ocrError}</div>}
                </>
              )}
              {sourceTab==='pdf'&&<PDFUploader onPageExtracted={handlePDFPage}/>}

              {/* Voice tab */}
              {sourceTab==='voice'&&(
                <div>
                  <div style={{ marginBottom:'1rem',padding:'1rem',background:'var(--paper)',borderRadius:'var(--radius-md)',border:'1px solid var(--paper-3)' }}>
                    <div style={{ fontSize:'.8rem',color:'var(--ink-3)',marginBottom:'.875rem',lineHeight:1.5 }}>
                      Speak your question or read a textbook passage aloud.<br/>
                      Whisper will transcribe it locally — then Explain or Quiz it.
                    </div>
                    <VoiceInput
                      onTranscript={handleTranscript}
                      language={language}
                      disabled={false}
                    />
                  </div>
                  {hasText&&textSource==='Voice'&&(
                    <div className="status-bar success" style={{ marginTop:'.5rem' }}>
                      ✓ Transcript ready — use Explain or Generate Quiz below
                    </div>
                  )}
                </div>
              )}

              {/* Extracted text */}
              {hasText&&(
                <div style={{ marginTop:'1.25rem' }}>
                  <div className="section-divider" style={{ marginBottom:'1.25rem' }}/>
                  <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'.75rem' }}>
                    <div className="card-title" style={{ marginBottom:0,fontSize:'.9rem' }}>
                      {textSource==='Voice' ? '🎤 Transcript' : 'Extracted text'}
                    </div>
                    {textSource&&<span style={{ fontSize:'.72rem',color:'var(--ink-3)',fontStyle:'italic' }}>{textSource}</span>}
                  </div>
                  <TextDisplay text={extractedText} wordCount={wordCount} onEdit={()=>setShowEditModal(true)}/>
                </div>
              )}
            </div>

            {/* Step 2 — Actions */}
            {hasText&&(
              <div className="card">
                <div className="card-title"><span className="step-num">2</span>Choose Language &amp; Action</div>

                {/* Language row */}
                <div style={{ display:'flex',alignItems:'center',gap:'1rem',flexWrap:'wrap',marginBottom:'.75rem' }}>
                  <span style={{ fontSize:'.8rem',color:'var(--ink-3)',fontWeight:500 }}>Language:</span>
                  <LanguageToggle value={language} onChange={l=>{ setLanguage(l); setExplanation(''); setQuestions(null); setFlashcards(null) }}/>
                </div>

                {/* Difficulty row */}
                <div style={{ display:'flex',alignItems:'flex-start',gap:'1rem',flexWrap:'wrap',marginBottom:'.75rem' }}>
                  <span style={{ fontSize:'.8rem',color:'var(--ink-3)',fontWeight:500,paddingTop:'.35rem' }}>Difficulty:</span>
                  <DifficultySelector value={difficulty} onChange={d=>{ setDifficulty(d); setExplanation(''); setQuestions(null); setFlashcards(null) }}/>
                </div>

                <div style={{ height:'1px',background:'var(--paper-3)',margin:'.5rem 0 .75rem' }}/>

                <div className="btn-row">
                  <div style={{ display:'flex',alignItems:'center',gap:'.5rem' }}>
                    <button className="btn btn-primary" onClick={handleExplain} disabled={!canAct||actionBusy}>
                      {explainLoading?<><span className="spinner"/>Explaining…</>:'💡 Explain'}
                    </button>
                    <SavedBadge show={sessionSaved}/>
                  </div>
                  <div style={{ display:'flex',alignItems:'center',gap:'.5rem' }}>
                    <button className="btn btn-secondary" onClick={handleQuiz} disabled={!canAct||actionBusy}>
                      {quizLoading?<><span className="spinner"/>Generating…</>:'❓ Quiz'}
                    </button>
                    <select value={numQuestions} onChange={e=>setNumQuestions(Number(e.target.value))} disabled={!canAct||actionBusy}
                      style={{ padding:'.5rem .55rem',border:'1px solid var(--paper-3)',borderRadius:'6px',fontSize:'.78rem',fontFamily:'var(--font-body)',background:'var(--paper)',cursor:'pointer' }}>
                      {[2,3,4,5].map(n=><option key={n} value={n}>{n} Qs</option>)}
                    </select>
                  </div>
                  <div style={{ display:'flex',alignItems:'center',gap:'.5rem' }}>
                    <button onClick={handleFlashcards} disabled={!canAct||actionBusy}
                      style={{ display:'inline-flex',alignItems:'center',gap:'.45rem',fontFamily:'var(--font-display)',fontWeight:700,fontSize:'.85rem',letterSpacing:'.02em',padding:'.6rem 1.3rem',borderRadius:'var(--radius-sm)',border:'none',cursor:'pointer',textTransform:'uppercase',background:'var(--gold)',color:'#fff',opacity:(!canAct||actionBusy)?0.45:1,transition:'all var(--transition)' }}>
                      {cardsLoading?<><span className="spinner"/>Creating…</>:'🃏 Flashcards'}
                    </button>
                    <select value={numCards} onChange={e=>setNumCards(Number(e.target.value))} disabled={!canAct||actionBusy}
                      style={{ padding:'.5rem .55rem',border:'1px solid var(--paper-3)',borderRadius:'6px',fontSize:'.78rem',fontFamily:'var(--font-body)',background:'var(--paper)',cursor:'pointer' }}>
                      {[4,6,8,10,12].map(n=><option key={n} value={n}>{n} cards</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3 — Explanation */}
            {(explanation||explainLoading||explainError)&&(
              <div className="card">
                <div className="card-title" style={{ justifyContent:'space-between' }}>
                  <div style={{ display:'flex',alignItems:'center',gap:'.5rem' }}>
                    <span className="step-num" style={{ background:'var(--blue)' }}>3</span>
                    Explanation
                  </div>
                  <DifficultyBadge difficulty={difficulty}/>
                </div>
                <ExplanationPanel explanation={explanation} loading={explainLoading} error={explainError} language={language}/>
              </div>
            )}

            {/* Step 4 — Flashcards */}
            {(flashcards||cardsLoading||cardsError)&&(
              <div className="card">
                <div className="card-title" style={{ justifyContent:'space-between' }}>
                  <div style={{ display:'flex',alignItems:'center',gap:'.5rem' }}>
                    <span className="step-num" style={{ background:'var(--gold)' }}>4</span>
                    Flashcards
                    {flashcards&&<span style={{ fontSize:'.75rem',fontWeight:400,color:'var(--ink-3)',marginLeft:'.5rem' }}>— {flashcards.length} cards</span>}
                  </div>
                  <DifficultyBadge difficulty={difficulty}/>
                </div>
                <FlashcardDeck cards={flashcards} loading={cardsLoading} error={cardsError} language={language}/>
              </div>
            )}

            {/* Step 4/5 — Quiz */}
            {(questions||quizLoading||quizError)&&(
              <div className="card">
                <div style={{ display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'1rem' }}>
                  <div className="card-title" style={{ marginBottom:0 }}>
                    <span className="step-num" style={{ background:'var(--green)' }}>{stepBase}</span>Quiz
                  </div>
                  <SavedBadge show={quizSaved}/>
                </div>
                <QuizPanel questions={questions} loading={quizLoading} error={quizError} onScored={handleQuizScored} language={language}/>
              </div>
            )}
          </div>
        )}

        {mainTab==='progress'&&(
          <div style={{ marginTop:'1.5rem' }}><ProgressDashboard/></div>
        )}
      </main>

      <footer className="app-footer">
        Offline AI Learning Companion — all processing happens locally · no internet required
      </footer>
      {showEditModal&&<EditTextModal text={extractedText} onSave={handleSaveEdit} onClose={()=>setShowEditModal(false)}/>}
      {restoreToast&&<RestoreToast session={restoreToast} onDismiss={()=>setRestoreToast(null)}/>}
      <OfflineBanner />
      <PWAInstallPrompt />
    </div>
  )
}
