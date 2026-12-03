import { redirect } from 'next/navigation';

export default function SecretRedirect() {
  redirect('/share');
}
