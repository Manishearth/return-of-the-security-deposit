import "./style.css";
import { deposit } from "./game/deposit";
import { newState } from "./game/state";
import { Notebook } from "./ui/notebook";
import { SceneViewer } from "./viewer/SceneViewer";

const app = document.querySelector<HTMLDivElement>("#app")!;
app.innerHTML = `<div id="scene"></div><aside id="notebook" aria-label="Inspection form"></aside>`;

const game = deposit;
const state = newState(game);
const first = game.chapters[0].moments[0];

const viewer = new SceneViewer(app.querySelector<HTMLElement>("#scene")!);
const notebook = new Notebook(app.querySelector<HTMLElement>("#notebook")!, game, state, first);
viewer.onTap = (figure) => notebook.select(figure);
notebook.onView = (moment) => viewer.load(moment, game.faces);
viewer.load(first, game.faces);
