import card from "./ResultCard.module.css";

// A compact row for the mobile cards: label and name (two lines at most) on
// the left, distance on the right. Goes inside a `card.rows` list.
// `children` (e.g. a Try again button) go on the right instead.
export default function PlaceRow({ label, name, detail, children }) {
  return (
    <li className={card.placeRow}>
      <div className={card.placeRowText}>
        <p className={card.placeRowLabel}>{label}</p>
        <p className={card.placeRowName} title={name}>
          {name}
        </p>
      </div>
      {detail && <span className={card.placeRowDistance}>{detail}</span>}
      {children}
    </li>
  );
}
