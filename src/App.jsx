import { useEffect } from 'react'
import Hero from './components/Hero.jsx'
import About from './components/About.jsx'
import './App.css'

function App() {
  // arriving from another page at /#about: the section only exists after this render
  useEffect(() => {
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }, [])

  return (
    <>
      <Hero />
      <About />
    </>
  )
}

export default App
