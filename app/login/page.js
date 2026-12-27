import ActionForm from '../action-form';
import { loginAction } from '../actions';
export default function Login() {
  return (
    <main className="narrow">
      <h1>The Yogaguru Institute</h1>
      <p>Sign in to manage ID cards and certificates.</p>
      <ActionForm action={loginAction} label="Sign in" busy="Signing in…" className="stack">
        <label>Password<input type="password" name="password" autoComplete="current-password" required autoFocus /></label>
      </ActionForm>
    </main>
  );
}
