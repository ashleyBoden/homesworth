import { Link, NavLink, useLocation } from "react-router-dom";
import styles from "./Nav.module.css";

// Shared header: logo + "How it works" (and "New search" on desktop results).
// No hamburger menu: the links fit on every screen size.
export default function Nav() {
  const { pathname } = useLocation();

  return (
    <nav className={styles.nav} aria-label="Main">
      <div className={styles.inner}>
        <Link to="/" className={styles.logo}>
          <span className={styles.logoDot} aria-hidden="true" />
          Homesworth
        </Link>

        {/* The loading screen hides these on mobile (data-nav-links). */}
        <ul className={styles.navList} data-nav-links>
          {pathname === "/results" && (
            // Mobile has a back arrow beside the postcode instead.
            <li className={styles.desktopOnly} data-nav-new-search>
              <Link to="/" className={styles.navLink}>New search</Link>
            </li>
          )}
          <li>
            <NavLink to="/howitworks" className={styles.navLink}>How it works</NavLink>
          </li>
        </ul>
      </div>
    </nav>
  );
}
