import Link from 'next/link';
import { logoutAction } from './actions';
export default function Header() {
  return (
    <header className="top">
      <Link href="/" className="brand">The Yogaguru Institute</Link>
      <nav><Link href="/">Students</Link><Link href="/setup">Setup check</Link></nav>
      <form action={logoutAction}><button className="link">Sign out</button></form>
    </header>
  );
}
