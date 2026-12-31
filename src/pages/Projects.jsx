import { Link } from 'react-router-dom'
import Brand from '../components/Brand'

// Add a project here once it has photos and its own page.
const PROJECTS = [
  { to: '/projects/elimi-meadows', name: 'Elimi Meadows', status: 'Under construction', place: 'Gataka Road, Ongata Rongai', about: '70 plots, four-bedroom homes', img: '/elimi/house.webp' },
]

export default function Projects() {
  return (
    <div className="pj">
      <nav className="pj-nav plain">
        <Brand />
        <Link to="/login">Sign in</Link>
      </nav>
      <main className="pj-section">
        <h1>Our projects</h1>
        <p className="pj-lead">Open a project to choose a plot and book a visit.</p>
        <div className="pj-list">
          {PROJECTS.map((p) => (
            <Link key={p.to} to={p.to} className="pj-card">
              <img src={p.img} alt="" />
              <div>
                <span className="badge st-prog">{p.status}</span>
                <h2>{p.name}</h2>
                <p>{p.place}</p>
                <p className="muted">{p.about}</p>
                <span className="btnlink">View project</span>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <footer className="pj-foot">Nextage Engineering &amp; Properties Ltd.</footer>
    </div>
  )
}
