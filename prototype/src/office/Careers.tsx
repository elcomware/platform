import { OpenRoles } from '../site/OpenRoles'
import './people.css'
import '../site/careers.css'

// Keep the existing public vacancy links in old demos and bookmarks working.
export function Careers() {
  return (
    <main className="suite people-desk hr-careers">
      <div className="hr-careers-cover">
        <span>Careers · Demonstration</span>
        <h1>Make everyday work easier.</h1>
        <p>Help institutions connect the spaces, software and everyday tools their teams rely on.</p>
      </div>
      <OpenRoles lang="en" />
    </main>
  )
}
