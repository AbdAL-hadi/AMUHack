import React, { useEffect, useState } from 'react';
import Jerusalem3DExperience from './Jerusalem3DExperience.jsx';
import Jerusalem3DLanding from './Jerusalem3DLanding.jsx';
import './jerusalem3d.css';

export default function Jerusalem3D({ onImmersiveChange, lang = 'en' }) {
  const [immersive, setImmersive] = useState(false);

  useEffect(() => {
    onImmersiveChange?.(immersive);
    return () => onImmersiveChange?.(false);
  }, [immersive, onImmersiveChange]);

  return (
    <section className={`jerusalem3d${immersive ? ' jerusalem3d--immersive' : ''}`} aria-label="Jerusalem 3D Tour">
      {immersive
        ? <Jerusalem3DExperience lang={lang} onExit={() => setImmersive(false)} />
        : <Jerusalem3DLanding lang={lang} onEnter={() => setImmersive(true)} />}
    </section>
  );
}
