/**
 * CoinBubbles.jsx — floating, screen-projected coin bubbles over
 * buildings with rent due. Clicking collects instantly. Colour is never
 * the only signal: due/late/arrears also change the label text.
 */

/**
 * @param {Object} props
 * @param {Array<{buildingId:string, amount:number, late:boolean, arrears:boolean, x:number, y:number}>} props.bubbles
 * @param {(buildingId:string)=>void} props.onCollect
 */
export default function CoinBubbles({ bubbles, onCollect }) {
  return (
    <div className="coin-layer" aria-live="polite">
      {bubbles.map((b) => (
        <button
          key={b.buildingId}
          type="button"
          className={`coin-bubble ${b.arrears ? 'coin-bubble--arrears' : b.late ? 'coin-bubble--late' : 'coin-bubble--due'}`}
          style={{ left: `${b.x}px`, top: `${b.y}px` }}
          onClick={() => onCollect(b.buildingId)}
          title={b.arrears ? 'In arrears' : b.late ? 'Late rent' : 'Rent due: click to collect'}
        >
          £{b.amount}
          {b.arrears && <span className="coin-bubble__tag">arrears</span>}
          {!b.arrears && b.late && <span className="coin-bubble__tag">late</span>}
        </button>
      ))}
    </div>
  );
}
