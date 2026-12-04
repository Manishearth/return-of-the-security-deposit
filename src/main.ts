import "./style.css";
import { deposit } from "./game/deposit";
import { newState, restore, serialize } from "./game/state";
import { Notebook } from "./ui/notebook";
import { SceneViewer } from "./viewer/SceneViewer";

const SAVE = "deposit.file.v6";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `<main id="scene" aria-label="Scene"></main><aside id="notebook" aria-label="Inspection file"></aside>`;

const game = deposit;
let saved: string | null = null;
try {
  saved = localStorage.getItem(SAVE);
} catch {
  // Storage can be unavailable (private modes); the file then lasts for the session only.
}
const state = restore(game, saved) ?? newState(game);

const viewer = new SceneViewer(app.querySelector<HTMLElement>("#scene")!);
const notebook = new Notebook(app.querySelector<HTMLElement>("#notebook")!, game, state);
viewer.onTap = (figure) => notebook.select(figure);
notebook.onView = (moment) => viewer.load(moment, game.faces);
notebook.onChange = (s) => {
  try {
    localStorage.setItem(SAVE, serialize(s));
  } catch {
    // See above.
  }
};
viewer.load(notebook.moment(), game.faces);
notebook.onChange(state);
