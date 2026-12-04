import "./style.css";
import { sample } from "./game/sample";
import { newState } from "./game/state";
import { Notebook } from "./ui/notebook";
import { SceneViewer } from "./viewer/SceneViewer";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `<div id="scene"></div><aside id="notebook" aria-label="Notebook"></aside>`;

const game = sample;
const scene = game.scenes[0];
const state = newState(game);

const viewer = new SceneViewer(app.querySelector<HTMLElement>("#scene")!);
const notebook = new Notebook(app.querySelector<HTMLElement>("#notebook")!, game, scene, state);
viewer.onInspect = (target) => notebook.select(target);
viewer.load(scene);
