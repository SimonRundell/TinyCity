/**
 * HelpDialog.jsx — the controls reference, opened with the `?` key or
 * the Help button.
 */

const CONTROLS = [
  ['Left click', 'Use current tool, collect coin, select'],
  ['Left drag', 'Draw road, paint decorations'],
  ['Right drag', 'Orbit'],
  ['Middle drag or Shift + left drag', 'Pan'],
  ['Wheel', 'Zoom'],
  ['Q / E', 'Rotate camera 90 degrees'],
  ['W A S D or arrow keys', 'Pan'],
  ['Left / Right arrow while placing a building', "Rotate its facing (only matters if there's no road yet to autodetect from)"],
  ['1 to 4', 'Choose tool'],
  ['C', 'Collect all rent coins at once (5% handling fee, no combo)'],
  ['Space', 'Pause'],
  ['[ / ]', 'Slower / faster'],
  ['Esc', 'Cancel tool, close panel'],
  ['Ctrl + Z', 'Undo last placement'],
];

/** @param {{onClose:()=>void}} props */
export default function HelpDialog({ onClose }) {
  return (
    <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Help">
      <div className="dialog">
        <h2 className="dialog__title">How to play</h2>
        <p>Build roads and homes, add jobs, keep tenants happy, collect rent, grow the tier.</p>
        <p>Every home and shop needs power and water. A Generator and a Pump House each serve a few buildings nearby, and bigger plants unlock later. Each plant has a limit, so watch the Power and Water overlays. Tenants pay rent on their own day of the week, so coins appear through the week.</p>
        <table className="controls-table">
          <thead>
            <tr>
              <th>Input</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {CONTROLS.map(([input, action]) => (
              <tr key={input}>
                <td>{input}</td>
                <td>{action}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
