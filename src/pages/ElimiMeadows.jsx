import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Brand from '../components/Brand'
import BookVisit from '../components/BookVisit'
import PlotPicker from '../components/PlotPicker'
import { elimiMeadows } from '../lib/layouts/elimiMeadows'

const { plots, special } = elimiMeadows
const numbers = plots.map((p) => p.n).filter((n) => !special[n]).sort((a, b) => a - b)

const ROOMS = [
  ['lounge', 'Lounge with fireplace'],
  ['kitchen', 'Open kitchen and dining'],
  ['corner', 'Front entrance'],
  ['air', 'The plot from above'],
]

const LATEST = [
  ['site-late-dec-front', 'Roof frame and chimney up'],
  ['site-late-dec-chimney', 'Working on the chimney'],
  ['site-late-dec-side', 'Upper floor and roof'],
  ['site-late-dec-row', 'The road through the houses'],
  ['site-late-dec-walls', 'Upper walls going up'],
  ['site-late-dec-blocks', 'Blocks and ballast ready for the next houses'],
]

const EARLIER = [
  ['site-roof', 'Roof frame going on, 16 December 2026'],
  ['site-dec-16', 'Walls up, roof started, 16 December 2026'],
  ['site-row', 'Houses going up side by side, 16 December 2026'],
  ['site-walls', 'Upper floor and roof, 16 December 2026'],
  ['site-dec-02', 'Foundations and walls, 2 December 2026'],
]

// From the daily site reports, newest first.
const REPORTS = [
  ['30 December 2026', [
    ['Masonry walls', '2, 7'], ['Steel fixing', '5, 10'], ['Formwork', '5, 10'],
    ['Roofing', '3'], ['Plaster', '3, 4'], ['Plumbing', '6, 10'],
  ]],
  ['29 December 2026', [
    ['Masonry walls', '6'], ['Steel fixing', '5, 10'], ['Formwork', '5, 7'], ['Roofing', '2, 6'],
    ['Plaster', '2, 3, 4'], ['Beam casting', '7'], ['Windows', '3, 6'], ['Plumbing', '6, 9'],
  ]],
]

function Photos({ items }) {
  return (
    <div className="pj-rooms">
      {items.map(([n, label]) => (
        <figure key={n}>
          <img src={`/elimi/${n}.webp`} alt={label} loading="lazy" />
          <figcaption>{label}</figcaption>
        </figure>
      ))}
    </div>
  )
}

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

        <section className="pj-section">
          <h2>Look inside</h2>
          <Photos items={ROOMS} />
        </section>

        <PlotPicker plot={plot} onPlot={setPlot} />
        <BookVisit plot={special[plot] ? null : plot} onPlot={setPlot} plots={numbers} />

        <section className="pj-section">
          <h2>On site now</h2>
          <div className="pj-reports">
            {REPORTS.map(([date, work]) => (
              <div key={date}>
                <h3>{date}</h3>
                <dl>
                  {work.map(([job, houses]) => (
                    <div key={job}><dt>{job}</dt><dd>House {houses}</dd></div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <h3>End of December 2026</h3>
          <Photos items={LATEST} />
          <h3 className="pj-earlier">Earlier in December</h3>
          <Photos items={EARLIER} />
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
