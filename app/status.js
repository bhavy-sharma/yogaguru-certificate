const TEXT = { sent: 'Sent', sending: 'Sending', ready: 'Ready', waiting: 'Course running', missing: 'Details missing', failed: 'Failed' };
export default function Status({ state, doc }) {
  return <span className={`status ${state.status}`}>{TEXT[state.status]}{doc?.number ? <small>{doc.number}</small> : null}</span>;
}
