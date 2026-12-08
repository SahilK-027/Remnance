import './hitPops.scss';
import * as THREE from 'three';
import type { TrialHit } from '../../../Types/shrineHud';
import { elementFromTemplate } from '../../Utils/template';
import template from './hitPops.html?raw';

export default class HitPops {
  private readonly element: HTMLElement;
  private readonly point: THREE.Vector3;

  public constructor() {
    this.element = elementFromTemplate(template, 'HitPops');
    this.point = new THREE.Vector3();
    document.body.appendChild(this.element);
  }

  public pop(hit: TrialHit, camera: THREE.Camera): void {
    const { x, y, z } = hit.at;
    const screen = this.point.set(x, y, z).project(camera);
    if (screen.z > 1) return;
    const pop = document.createElement('div');
    pop.className = 'hit-pop';
    pop.classList.toggle('big', hit.isBig);
    pop.classList.toggle('miss', hit.isMiss);
    pop.textContent = hit.text;
    pop.style.left = `${String((screen.x * 0.5 + 0.5) * 100)}%`;
    pop.style.top = `${String((-screen.y * 0.5 + 0.5) * 100)}%`;
    pop.addEventListener('animationend', () => {
      pop.remove();
    });
    this.element.append(pop);
  }

  public destroy(): void {
    this.element.remove();
  }
}
