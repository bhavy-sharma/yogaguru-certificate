'use client';
import { useActionState } from 'react';

/** A form that disables its button while working and shows the result beside it. */
export default function ActionForm({ action, label, busy = 'Working…', confirm, disabled, quiet, className, children }) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form action={run} className={className} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}>
      {children}
      <button className={quiet ? 'btn quiet' : 'btn'} disabled={pending || disabled}>{pending ? busy : label}</button>
      <p role="status" className={state?.error || state?.ok === false ? 'note bad' : 'note good'} hidden={!state}>{state?.error || state?.message}</p>
    </form>
  );
}
