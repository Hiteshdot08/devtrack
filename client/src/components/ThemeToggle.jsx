import { useState } from 'react';

export default function ThemeToggle() {
  const [light, setLight] = useState(() => document.documentElement.classList.contains('light'));

  const toggle = () => {
    const next = !light;
    document.documentElement.classList.toggle('light', next);
    try {
      localStorage.setItem('theme', next ? 'light' : 'dark');
    } catch {
      // the choice is just not remembered
    }
    setLight(next);
  };

  return (
    <button type="button" onClick={toggle} aria-label={light ? 'Switch to dark mode' : 'Switch to light mode'} className="cursor-pointer text-lg">
      {light ? '🌙' : '☀️'}
    </button>
  );
}
