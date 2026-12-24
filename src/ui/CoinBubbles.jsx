/**
 * CoinBubbles.jsx — floating, screen-projected coin bubbles over buildings
 * with rent or business rates due. Clicking collects instantly. Colour is
 * never the only signal: due/late/arrears/rate also change the label text.
 */

/**
 * @param {Object} props
 * @param {Array<{buildingId:string, amount:number, type:'rent'|'rate', late:boolean, arrears:boolean, x:number, y:number}>} props.bubbles
 * @param {(buildingId:string)=>void} props.onCollect
 */
export default function CoinBubbles({ bubbles, onCollect }) {
  return (
    <div className="coin-layer" aria-live="polite">
      {bubbles.map((b) => {
        const isRate = b.type === 'rate';
        const modifier = isRate ? 'rate' : b.arrears ? 'arrears' : b.late ? 'late' : 'due';
        return (
          <button
            key={b.buildingId}
            type="button"
            className={`coin-bubble coin-bubble--${modifier}`}
            style={{ left: `${b.x}px`, top: `${b.y}px` }}
            onClick={() => onCollect(b.buildingId)}
            title={isRate ? 'Business rates due: click to collect' : b.arrears ? 'In arrears' : b.late ? 'Late rent' : 'Rent due: click to collect'}
          >
            £{b.amount}
            {isRate && <span className="coin-bubble__tag">rates</span>}
            {!isRate && b.arrears && <span className="coin-bubble__tag">arrears</span>}
            {!isRate && !b.arrears && b.late && <span className="coin-bubble__tag">late</span>}
          </button>
        );
      })}
    </div>
  );
}
