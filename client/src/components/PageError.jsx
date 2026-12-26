import { Link } from 'react-router-dom';

export default function PageError({ message }) {
  return (
    <div className="p-8 text-center">
      <p className="text-red-600">{message}</p>
      <Link to="/workspaces" className="mt-4 inline-block text-blue-600">Back to my workspaces</Link>
    </div>
  );
}
