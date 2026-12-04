import { sample } from "./game/sample";

// Placeholder entry point until the viewer and notebook exist.
const app = document.querySelector<HTMLDivElement>("#app")!;
app.textContent = `${sample.title}: ${sample.scenes.length} scene, ${sample.people.length} housemates.`;
