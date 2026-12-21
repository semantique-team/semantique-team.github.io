import { useEffect, useRef, useState } from 'react'
import { articles } from './articles.generated'
import BlurText from './components/BlurText'
import { TextRoll } from './components/TextRoll'

const people = [
  {
    name: 'Roberto Zanolli',
    linkedin: 'https://www.linkedin.com/in/roberto-zanolli-2003-bo/',
    github: 'https://github.com/RobertoZanolli',
  },
  {
    name: 'Tancredi Bosi',
    linkedin: 'https://www.linkedin.com/in/tancredi-bosi-747004298/',
    github: 'https://github.com/tancredibosi',
  },
]

function keepModelIds(text: string) {
  return text.replace(/\b(ANT|MOTH)-([0-9A-Za-z]+)\b/g, '$1\u2011$2')
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
      <path d="M3.25 8h9.5M8.5 3.75 12.75 8 8.5 12.25" />
    </svg>
  )
}

function App() {
  // The landing page teases only the most recent article; the full list lives
  // at /articles/ (generated from content/articles/*.md).
  const latestArticle = articles[0]

  const [menuOpen, setMenuOpen] = useState(false)
  const headerRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        toggleRef.current?.focus()
      }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const desktop = window.matchMedia('(min-width: 761px)')
    const onBreakpoint = (event: MediaQueryListEvent) => {
      if (event.matches) setMenuOpen(false)
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    desktop.addEventListener('change', onBreakpoint)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
      desktop.removeEventListener('change', onBreakpoint)
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header ref={headerRef} className={`site-header${menuOpen ? ' nav-open' : ''}`}>
        <a className="brand" href="#top" aria-label="Semantique home">
          <img src="/logo.svg" alt="Semantique" />
        </a>

        <button
          ref={toggleRef}
          className="nav-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span className="nav-toggle-open">Menu</span>
          <span className="nav-toggle-close">Close</span>
        </button>

        <nav id="site-nav" className="site-nav" aria-label="Main navigation">
          <a href="/" aria-current="page" onClick={closeMenu}>
            Lab
          </a>
          <a href="/models/" onClick={closeMenu}>
            Models
          </a>
          <a href="/articles/" onClick={closeMenu}>
            Articles
          </a>
        </nav>
      </header>

      <main id="main">
        <section className="hero page-shell" id="top" aria-labelledby="hero-title" data-rail-label="Semantique">
          <div className="hero-copy">
            <p className="eyebrow"><span className="status-dot" /> AI engineering lab</p>
            <h1 id="hero-title">
              Creative uses of language models, <em>for real problems.</em>
            </h1>
            <BlurText
              className="hero-description"
              text="Semantique is a small lab exploring how large language models can be applied to practical problems in new ways."
              animateBy="words"
              direction="top"
              delay={28}
              distance={16}
              blur={6}
              stepDuration={0.28}
              threshold={0.1}
            />
            <a className="text-link" href="#lab">
              Explore the lab <ArrowIcon />
            </a>
          </div>

          <div className="hero-panel on-ink" aria-label="Published models: ANT and Moth">
            <div className="panel-topline">
              <span>Semantique / Models</span>
              <span className="panel-index">02</span>
            </div>
            <div className="mark-stage">
              <span className="stage-label">Active tracks</span>
              <img className="spider-mark" src="/favicon.png" alt="" />
              <span className="stage-coordinate">ANT · MOTH</span>
            </div>
            <div className="panel-links-stack">
              <a className="panel-row-link" href="/models/ant/">
                <div>
                  <span className="micro-label">Decision</span>
                  <p>ANT System 1 models</p>
                </div>
                <span className="panel-arrow" aria-hidden="true">
                  <ArrowIcon />
                </span>
              </a>
              <a className="panel-row-link" href="/models/moth/">
                <div>
                  <span className="micro-label">Speech-to-text</span>
                  <p>Moth IT + EN models</p>
                </div>
                <span className="panel-arrow" aria-hidden="true">
                  <ArrowIcon />
                </span>
              </a>
            </div>
          </div>

          <div className="hero-index" aria-hidden="true">
            <span>01 — 03</span>
            <span className="index-rule" />
            <span>Scroll to explore</span>
          </div>
        </section>

        <section className="lab-section page-shell section-grid" id="lab" aria-labelledby="lab-title">
          <div className="section-intro">
            <p className="eyebrow"><span className="section-slash">//</span> The lab</p>
            <h2 id="lab-title">We study creative ways to put LLMs to work.</h2>
          </div>
          <div className="section-body">
            <p className="body-lead">
              We prototype applications for open-source language models and put
              them in front of real problems.
            </p>
            <p>
              We share every experiment as it happens: what worked, what failed,
              and what we&apos;d try next.
            </p>
            <div className="focus-card">
              <div className="focus-card-heading">
                <span className="micro-label">Current tracks</span>
                <span className="focus-spark" aria-hidden="true">✳</span>
              </div>
              <h3>Small open models, built to run locally</h3>
              <p>
                We are building two families: System 1 decision models (ANT) for
                calibrated routing, and compact Italian + English speech-to-text
                models (Moth) that run in a browser tab.
              </p>
              <div className="focus-links">
                <a className="text-link" href="/models/ant/">
                  ANT family <ArrowIcon />
                </a>
                <a className="text-link" href="/models/moth/">
                  Moth family <ArrowIcon />
                </a>
              </div>
              <div className="focus-tags" aria-label="Research focus">
                <span>Open source</span>
                <span>Decision models</span>
                <span>Speech-to-text</span>
              </div>
            </div>
          </div>
        </section>

        <section className="about-section page-shell" id="about" aria-labelledby="about-title">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow"><span className="section-slash">//</span> About</p>
              <h2 id="about-title">Two young AI engineers.</h2>
            </div>
          </div>

          <div className="people-list">
            {people.map((person) => (
              <div className="person-row" key={person.name}>
                <span className="person-name">{person.name}</span>
                <div className="person-links">
                  <a
                    className="person-cta"
                    href={person.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${person.name} on LinkedIn (opens in a new tab)`}
                  >
                    LinkedIn <ArrowIcon />
                  </a>
                  <a
                    className="person-cta"
                    href={person.github}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${person.name} on GitHub (opens in a new tab)`}
                  >
                    GitHub <ArrowIcon />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="articles-section page-shell" id="articles" aria-labelledby="articles-title">
          <div className="section-heading-row">
            <div>
              <p className="eyebrow"><span className="section-slash">//</span> Articles</p>
              <h2 id="articles-title">Notes from the lab.</h2>
            </div>
            {articles.length > 0 && (
              <a className="micro-label articles-index-link" href="/articles/">
                All articles <ArrowIcon />
              </a>
            )}
          </div>

          {latestArticle ? (
            <div className="articles-list">
              <a className="article-row" href={latestArticle.href}>
                <span className="article-row-copy">
                  <span className="article-title">{keepModelIds(latestArticle.title)}</span>
                  <span className="article-summary">{latestArticle.summary}</span>
                </span>
                <span className="article-cta">
                  <span className="article-date">{latestArticle.displayDate}</span>
                  Read <ArrowIcon />
                </span>
              </a>
            </div>
          ) : (
            <div className="empty-state">
              <span className="empty-symbol" aria-hidden="true">✳</span>
              <div>
                <h3>Nothing published yet.</h3>
                <p>When we have something to share, it will find its way here.</p>
              </div>
              <span className="empty-coordinate">S / NOTES</span>
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer page-shell">
        <a className="footer-brand" href="#top">
          <TextRoll>semantique.</TextRoll>
        </a>
        <span>AI engineering lab</span>
        <a href="#top" className="back-to-top">Back to top <ArrowIcon /></a>
      </footer>
    </>
  )
}

export default App
