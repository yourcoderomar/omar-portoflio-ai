import heroImg from '../assets/hero.jpg'
import Navbar from './Navbar.jsx'

function Hero() {
  return (
    <header className="hero">
      <img src={heroImg} alt="Kneeling on a paddleboard at sea, holding a paddle under a bright sun" />
      <Navbar />
      <footer>
        <span className="pair">design <i aria-hidden="true" /> development</span>
        <span>Made in Egypt</span>
      </footer>
    </header>
  )
}

export default Hero
