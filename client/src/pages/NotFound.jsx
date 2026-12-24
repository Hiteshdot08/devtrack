import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="mx-auto mt-24 max-w-md text-center">
      <h1 className="text-5xl font-bold text-blue-600">404</h1>
      <p className="mt-3 text-gray-600">This page does not exist.</p>
      <Link to="/" className="mt-6 inline-block rounded bg-blue-600 px-5 py-2 text-white">Go home</Link>
    </main>
  );
}
