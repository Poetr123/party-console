window.gameMounts = Object.create(null);

const gameScripts = new Map();

function loadGameScript(path) {
  if (!gameScripts.has(path)) {
    const loading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = path;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error(`Gagal memuat ${path}`));
      };
      document.head.appendChild(script);
    });
    gameScripts.set(path, loading.catch((error) => {
      gameScripts.delete(path);
      throw error;
    }));
  }
  return gameScripts.get(path);
}

window.GameLoader = {
  revision: 0,
  styles: [],

  unloadGame() {
    this.revision++;
    try {
      window.currentGameCleanup?.();
    } finally {
      window.currentGameCleanup = null;
      this.styles.forEach((style) => style.remove());
      this.styles = [];
      document.getElementById("gameContainer").replaceChildren();
    }
  },

  async loadGame(game) {
    this.unloadGame();
    const revision = this.revision;
    const container = document.getElementById("gameContainer");
    container.textContent = "Menyiapkan arena…";

    try {
      for (const href of game.client.styles) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        document.head.appendChild(link);
        this.styles.push(link);
      }

      for (const path of game.client.scripts) {
        await loadGameScript(path);
        if (revision !== this.revision) return;
      }

      container.replaceChildren();
      window.gameMounts[game.id]();
    } catch (error) {
      if (revision !== this.revision) return;
      console.error(error);
      this.unloadGame();
      container.textContent = "Arena gagal dimuat. Host bisa kembali ke lobby melalui menu controller.";
    }
  }
};
