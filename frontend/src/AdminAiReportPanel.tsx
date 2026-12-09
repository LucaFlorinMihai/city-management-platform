import { useState, type FormEvent } from 'react'
import { AlertCircle, FileText, Loader2, Send, Sparkles } from 'lucide-react'
import { apiError, askAdminAi } from './api'

const PRESET_QUESTIONS = [
  'Care sunt cele mai urgente sesizări care au nevoie de intervenție rapidă?',
  'Fă-mi un raport cu încărcarea pe departamente și câte sesizări deschise are fiecare.',
  'Ce sesizări sunt înregistrate în zona Observatorului sau Memorandumului și în ce stadiu sunt?',
  'Care sunt sesizările cu cele mai multe voturi care nu au fost încă rezolvate?'
]

export function AdminAiReportPanel() {
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim()
    if (!trimmed || loading) return

    setQuestion(trimmed)
    setLoading(true)
    setError(null)

    try {
      const result = await askAdminAi(trimmed)
      setAnswer(result)
    } catch (err) {
      setError(apiError(err))
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    void handleAsk(question)
  }

  return (
    <section className="panel" style={{ marginTop: '1.25rem', padding: '1.35rem' }}>
      <div className="section-heading">
        <div>
          <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <Sparkles size={13} /> Raportare decizională AI
          </div>
          <h2>Asistent Administrativ AI</h2>
          <p>Interogați registrul municipal și prioritizați intervențiile în limbaj natural.</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.9rem' }}>
        {PRESET_QUESTIONS.map((preset) => (
          <button
            key={preset}
            type="button"
            className="button secondary"
            disabled={loading}
            onClick={() => void handleAsk(preset)}
            style={{ fontSize: '0.8rem', padding: '0.42rem 0.75rem', textAlign: 'left' }}
          >
            {preset}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ex: Spune-mi despre sesizările din cartierul Mănăștur și stadiul acestora…"
          style={{
            flex: 1,
            minWidth: '240px',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            border: '1px solid var(--border-strong)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: '0.9rem'
          }}
        />
        <button type="submit" className="button primary" disabled={loading || !question.trim()}>
          {loading ? (
            <>
              <Loader2 size={15} className="spin" /> Se analizează…
            </>
          ) : (
            <>
              <Send size={15} /> Generează raport
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="error-banner" style={{ marginTop: '0.9rem' }}>
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {answer && !error && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1rem 1.1rem',
            borderRadius: '12px',
            background: 'var(--subtle)',
            border: '1px solid var(--border)'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.75rem',
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: 'var(--primary)',
              marginBottom: '0.45rem'
            }}
          >
            <FileText size={14} /> Analiză și recomandări AI
          </div>
          <div style={{ fontSize: '0.92rem', lineHeight: 1.6, whiteSpace: 'pre-line', color: 'var(--text)' }}>
            {answer}
          </div>
        </div>
      )}
    </section>
  )
}