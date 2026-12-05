import { useServerFeature } from '../status/serverFeatures';
import { NicknameForm } from './NicknameForm';

/** Profile settings card. Hidden while the games are switched off on the backend. */
export function NicknameSettings() {
  const wordRace = useServerFeature('game.wordRace');
  if (!wordRace || wordRace.code === 'FEATURE_DISABLED') return null;
  return (
    <section className="settings-card" aria-labelledby="settings-nickname">
      <h2 id="settings-nickname" className="settings-card__title">
        Takma ad
      </h2>
      <p className="settings-card__text">
        Yabancılarla oynadığın oyunlarda gerçek adın yerine bu ad görünür.
      </p>
      <NicknameForm />
    </section>
  );
}
