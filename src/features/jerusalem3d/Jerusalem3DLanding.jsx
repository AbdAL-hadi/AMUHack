import React from 'react';

export default function Jerusalem3DLanding({ onEnter, lang = 'en' }) {
  const t = (en, ar) => lang === 'ar' ? ar : en;
  return (
    <div className="jerusalem3d__landing">
      <div className="jerusalem3d__landing-glow" aria-hidden="true" />
      <div className="jerusalem3d__welcome-card">
        <div className="jerusalem3d__seal" aria-hidden="true"><span>J</span></div>
        <p className="jerusalem3d__eyebrow">{t('A real-world 3D capture','مسح ثلاثي الأبعاد من الواقع')}</p>
        <h1>{t('Jerusalem Virtual Heritage','تراث القدس الافتراضي')}</h1>
        <p className="jerusalem3d__subtitle">{t('Experience Jerusalem in 3D','استكشف القدس بتقنية ثلاثية الأبعاد')}</p>
        <button className="jerusalem3d__primary" type="button" onClick={onEnter}>
          <span>{t('Enter Experience','ابدأ الجولة')}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 6l4 4-4 4" /></svg>
        </button>
        <p className="jerusalem3d__credit"><a href="https://sketchfab.com/3d-models/the-old-city-jerusalem-b95472ba76a74c7dac4b9a8d482b6055" target="_blank" rel="noreferrer">“The Old City Jerusalem” by MiddleAsset</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
      </div>
    </div>
  );
}
