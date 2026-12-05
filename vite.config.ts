import { defineConfig } from "vite";

// handoff/ is a scratch folder other tools write into (whole sandbox clones at times): watching it has taken the
// dev server down with EBUSY, and nothing in it is part of the game.
export default defineConfig({
  server: { watch: { ignored: ["**/handoff/**", "**/.worktrees/**", "**/shots/**"] } },
  optimizeDeps: { entries: ["index.html", "shapes.html", "sound.html"] },
});
