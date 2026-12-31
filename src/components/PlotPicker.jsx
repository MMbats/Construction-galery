import { Link } from 'react-router-dom'
import { elimiMeadows } from '../lib/layouts/elimiMeadows'

const { plots, special } = elimiMeadows

// Nextage's estate plan with a clickable box over every plot. The boxes use the picture's own pixels.
export default function PlotPicker({ plot, onPlot }) {
  return (
    <section className="pj-section" id="plots">
      <h2>Choose your plot</h2>
      <p className="pj-lead">Tap a plot on the plan.<span className="pj-swipe"> Swipe sideways to see them all.</span></p>
      <div className="pj-estate">
        <svg viewBox="0 40 1080 516" role="group" aria-label="Elimi Meadows estate plan">
          <image href="/elimi/plan.webp" y="40" width="1080" height="516" />
          {plots.map((p) => (
            <rect
              key={p.n} x={p.x} y={p.y} width={p.w} height={p.h} className={plot === p.n ? 'on' : ''}
              role="button" tabIndex="0" aria-label={`Plot ${p.n}`} aria-pressed={plot === p.n}
              onClick={() => onPlot(p.n)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPlot(p.n) } }}
            />
          ))}
        </svg>
      </div>
      <div className="pj-picked" aria-live="polite">
        {plot == null && <p className="pj-lead">No plot chosen yet.</p>}
        {plot != null && special[plot] && (
          <div>
            <h3>Plot {plot}</h3>
            <p>{special[plot]}. No house is planned here.</p>
          </div>
        )}
        {plot != null && !special[plot] && (
          <>
            <img src="/elimi/house.webp" alt="Two-storey villa with a balcony and stone chimney" />
            <div>
              <h3>Plot {plot}</h3>
              <p>Four-bedroom villa with a balcony and its own garden.</p>
              <div className="pj-actions">
                <a className="btnlink" href="#visit">Book a visit</a>
                <Link className="btnlink secondary" to="/signup">I own this house</Link>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
