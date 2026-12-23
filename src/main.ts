import './ui/styles.css';
import { AfterimageApp } from './ui/app.ts';

const canvasContainer = document.getElementById('canvas-container');
const uiRoot = document.getElementById('ui-root');

if (canvasContainer && uiRoot) {
  new AfterimageApp(canvasContainer, uiRoot);
}
