import { Game } from './game';
import { Hud } from './hud';
import { Physics } from './physics';
import { Stage } from './scene';
import { clearState } from './storage';

async function boot(): Promise<void> {
  const hud = new Hud();
  if (new URLSearchParams(location.search).has('reset')) clearState();
  try {
    const canvas = document.getElementById('game') as HTMLCanvasElement;
    const stage = new Stage(canvas);
    hud.setLoading('Загрузка физики…');
    const physics = await Physics.create();
    hud.setLoading('Раскладываем монеты…');
    await new Promise(r => setTimeout(r, 0)); // let the text paint before the settle loop
    new Game(stage, physics, hud).start();
    hud.loaded();
  } catch (err) {
    console.error(err);
    hud.setLoading('Не удалось запустить игру: нужен WebGL и WebAssembly');
  }
}

void boot();
