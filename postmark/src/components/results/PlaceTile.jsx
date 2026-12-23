import card from "./ResultCard.module.css";

// A tile with a label, a name in a fixed two-line space and a detail line
// pinned to the bottom, so tiles in a row line up. `children` (e.g. a Try
// again button) go below.
export default function PlaceTile({ label, name, detail, children }) {
  return (
    <div className={card.tile}>
      <p className={card.label}>{label}</p>
      <p className={`${card.trunc} ${card.tileName}`} title={name}>
        {name}
      </p>
      {detail && <p className={`${card.detail} ${card.tileDetail}`}>{detail}</p>}
      {children}
    </div>
  );
}
