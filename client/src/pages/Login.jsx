import { Link, useLocation } from 'react-router-dom';
import AuthForm from '../components/AuthForm';
import { useAuth } from '../context/useAuth';

export default function Login() {
  const { login } = useAuth();
  const { state } = useLocation();
  return (
    <>
      {state?.notice && <p className="mt-6 text-center text-green-700">{state.notice}</p>}
      <AuthForm
        title="Login"
        submitLabel="Login"
        fields={[
          { name: 'email', label: 'Email', type: 'email' },
          { name: 'password', label: 'Password', type: 'password' },
        ]}
        onSubmit={({ email, password }) => login(email, password)}
      >
        <Link to="/forgot-password" className="block text-center text-sm text-blue-600">Forgot password?</Link>
        <p className="text-center text-sm text-gray-600">
          New here? <Link to="/signup" className="ml-2 text-blue-600">Sign up</Link>
        </p>
      </AuthForm>
    </>
  );
}
