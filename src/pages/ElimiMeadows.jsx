import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand'
import BookVisit from '../components/BookVisit'
import PlotPicker from '../components/PlotPicker'
import { elimiMeadows } from '../lib/layouts/elimiMeadows'

const { plots, special } = elimiMeadows
const numbers = plots.map((p) => p.n).filter((n) => !special[n]).sort((a, b) => a - b)

const ON_SITE = [
  ['site-dec-16', 'Roof frame going on, 16 December 2026'],
  ['site-dec-02', 'Foundations and walls, 2 December 2026'],
]

export default function ElimiMeadows() {
  const [plot, setPlot] = useState(null)
  useEffect(() => {
    const old = document.title
    document.title = 'Elimi Meadows | Nextage'
    return () => { document.title = old }
  }, [])

  return (
    <div className="pj">
      <header className="pj-hero" style={{ backgroundImage: 'url(/elimi/house.webp)' }}>
        <nav className="pj-nav">
          <Link to="/projects"><Brand /></Link>
          <Link to="/login">Sign in</Link>
        </nav>
        <div className="pj-title">
          <h1>Elimi Meadows</h1>
          <p>Four-bedroom homes on Gataka Road, Ongata Rongai</p>
          <div className="pj-actions">
            <a className="btnlink" href="#plots">Choose a plot</a>
            <a className="btnlink secondary" href="#visit">Book a visit</a>
          </div>
        </div>
      </header>

      <main>
        <dl className="pj-facts">
          <div><dt>Bedrooms</dt><dd>4</dd></div>
          <div><dt>Bathrooms</dt><dd>4</dd></div>
          <div><dt>Size</dt><dd>170 m²</dd></div>
          <div><dt>Community</dt><dd>Gated</dd></div>
        </dl>

        <PlotPicker plot={plot} onPlot={setPlot} />
        <BookVisit plot={special[plot] ? null : plot} onPlot={setPlot} plots={numbers} />

        <section className="pj-section">
          <h2>On site now</h2>
          <div className="pj-rooms">
            {ON_SITE.map(([n, label]) => (
              <figure key={n}>
                <img src={`/elimi/${n}.webp`} alt={label} loading="lazy" />
                <figcaption>{label}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="pj-owner">
          <div>
            <h2>Bought a house here?</h2>
            <p>Watch it being built. Photos and reports from the site, wherever you are.</p>
            <p className="pj-price"><strong>$25</strong> a month, or <strong>$240</strong> a year</p>
          </div>
          <div className="pj-actions">
            <Link className="btnlink" to="/signup">Follow my house</Link>
            <Link className="btnlink secondary" to="/login">Sign in</Link>
          </div>
        </section>
      </main>
      <footer className="pj-foot">Nextage Engineering &amp; Properties Ltd.</footer>
    </div>
  )
}
