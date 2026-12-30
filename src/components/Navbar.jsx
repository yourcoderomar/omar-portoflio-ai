function Navbar() {
  return (
    <nav>
      <a className="logo" href="/" aria-label="Omar">O<small>&copy;</small></a>
      <a href="/">Home</a>
      <a href="/#work">Work</a>
      <a href="/#about">About</a>
      <a href="/#contact">Contact</a>
      <a href="/ask/">Ask me</a>
      {/* decorative until there is a menu to open */}
      <span className="menu" aria-hidden="true" />
    </nav>
  )
}

export default Navbar
