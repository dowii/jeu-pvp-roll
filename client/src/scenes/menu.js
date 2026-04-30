// Gère l'écran de menu d'entrée du pseudo
// Une fois validé, on cache le menu et on appelle onPlay(pseudo)

export function initMenu(onPlay) {
  const menu = document.getElementById('menu');
  const input = document.getElementById('pseudo');
  const button = document.getElementById('play');
  const status = document.getElementById('status');

  // Pseudo par défaut sympa pour les tests rapides
  input.value = 'Joueur' + Math.floor(Math.random() * 1000);
  input.focus();
  input.select();

  const submit = async () => {
    const pseudo = (input.value || '').trim().slice(0, 16);
    if (!pseudo) {
      status.textContent = 'Entre un pseudo';
      return;
    }
    button.disabled = true;
    status.textContent = 'Connexion au serveur...';
    try {
      await onPlay(pseudo);
      // Si on arrive ici, la connexion a réussi : on masque le menu
      menu.style.display = 'none';
      document.getElementById('hud').classList.add('visible');
      document.getElementById('playerlist').classList.add('visible');
      document.getElementById('crosshair').classList.add('visible');
      document.getElementById('hud-name').textContent = pseudo;
    } catch (err) {
      console.error(err);
      status.textContent = 'Erreur de connexion : ' + (err?.message || err);
      button.disabled = false;
    }
  };

  button.addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
  });
}
