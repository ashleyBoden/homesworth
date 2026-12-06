import { Link, NavLink, useLocation } from "react-router-dom";
import styles from "./Nav.module.css";
import { useState } from "react";

export default function Nav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className={styles.nav} aria-label="Main">
      <div className={styles.inner}>
        <Link to="/" className={styles.logo} onClick={closeMenu}>
          <span className={styles.logoDot} aria-hidden="true" />
          Homesworth
        </Link>

        <ul
          id="nav-links"
          className={`${styles.navList} ${menuOpen ? styles.navListOpen : ""}`}
        >
          {pathname === "/results" && (
            <li>
              <Link to="/" className={styles.navLink} onClick={closeMenu}>New search</Link>
            </li>
          )}
          <li>
            <NavLink to="/howitworks" className={styles.navLink} onClick={closeMenu}>How it works</NavLink>
          </li>
        </ul>

        <button
          type="button"
          className={styles.hamburger}
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Menu"
          aria-expanded={menuOpen}
          aria-controls="nav-links"
        >
          ☰
        </button>
      </div>
    </nav>
  );
}
