import "./style.css";
import { aviary } from "./game/aviary";
import { newState } from "./game/state";
import { Notebook } from "./ui/notebook";
import { SceneViewer } from "./viewer/SceneViewer";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `<div id="scene"></div><aside id="notebook" aria-label="Inspection form"></aside>`;

const game = aviary;
const state = newState(game);
const first = game.scenes[0];

const viewer = new SceneViewer(app.querySelector<HTMLElement>("#scene")!);
const notebook = new Notebook(app.querySelector<HTMLElement>("#notebook")!, game, state, first);
viewer.onTap = (figure) => notebook.select(figure);
notebook.onView = (scene) => viewer.load(scene, game.faces);
viewer.load(first, game.faces);
