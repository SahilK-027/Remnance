import * as THREE from 'three';
import { SCOPE } from '../../../Config/scope';
import type { ScopeFrameBox, ScopeSubject } from '../../../Types/scope';
import { frameShare } from '../../Utils/smoothing';
import { templatePart } from '../../Utils/template';

export default class ScopeFrame {
  private readonly element: SVGGElement;
  private readonly corners: SVGPathElement;
  private readonly label: SVGTextElement;
  private readonly box: ScopeFrameBox;
  private readonly goal: ScopeFrameBox; // where the box is easing to
  private readonly point: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private isShown: boolean;

  public constructor(element: SVGGElement) {
    this.element = element;
    this.corners = templatePart(element, 'path', SVGPathElement, 'ScopeFrame');
    this.label = templatePart(element, 'text', SVGTextElement, 'ScopeFrame');
    this.box = { left: 0, top: 0, right: 0, bottom: 0 };
    this.goal = { left: 0, top: 0, right: 0, bottom: 0 };
    this.point = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.isShown = false;
  }

  public hide(): void {
    if (!this.isShown) return;
    this.isShown = false;
    this.element.classList.remove('seen');
  }

  public update(
    subject: ScopeSubject | null,
    camera: THREE.Camera,
    scale: number,
    delta: number,
  ): void {
    if (!subject || !this.measure(subject, camera, scale)) {
      this.hide();
      return;
    }
    this.fit();
    if (this.isShown) this.ease(frameShare(SCOPE.frame.easing, delta));
    else this.start();
    if (this.label.textContent !== subject.name)
      this.label.textContent = subject.name;
    this.draw();
  }

  private measure(
    { body, middle, radius }: ScopeSubject,
    camera: THREE.Camera,
    scale: number,
  ): boolean {
    const { goal, point, up } = this;
    goal.left = Infinity;
    goal.top = Infinity;
    goal.right = -Infinity;
    goal.bottom = -Infinity;
    if (body) {
      body.traverseVisible((child) => {
        if (child instanceof THREE.Mesh)
          this.includeMesh(child as THREE.Mesh, camera, scale);
      });
    } else {
      up.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(radius);
      this.include(point.copy(middle).add(up), camera, scale);
      this.include(point.copy(middle).sub(up), camera, scale);
      const half = (goal.bottom - goal.top) / 2;
      goal.left -= half;
      goal.right += half;
    }
    return goal.left < goal.right;
  }

  private includeMesh(
    mesh: THREE.Mesh,
    camera: THREE.Camera,
    scale: number,
  ): void {
    const { count } = mesh.geometry.getAttribute('position');
    const step = Math.max(1, Math.floor(count / SCOPE.frame.samples));
    for (let index = 0; index < count; index += step) {
      mesh.getVertexPosition(index, this.point).applyMatrix4(mesh.matrixWorld);
      this.include(this.point, camera, scale);
    }
  }

  private include(
    point: THREE.Vector3,
    camera: THREE.Camera,
    scale: number,
  ): void {
    const { goal } = this;
    const { width, height } = SCOPE.lens;
    point.project(camera);
    if (point.z >= 1) return;
    const x = width / 2 + (point.x * window.innerWidth) / 2 / scale;
    const y = height / 2 - (point.y * window.innerHeight) / 2 / scale;
    goal.left = Math.min(goal.left, x);
    goal.right = Math.max(goal.right, x);
    goal.top = Math.min(goal.top, y);
    goal.bottom = Math.max(goal.bottom, y);
  }

  private fit(): void {
    const { goal } = this;
    const { area, pad, minSize } = SCOPE.frame;
    const growX = Math.max(pad, (minSize - (goal.right - goal.left)) / 2);
    const growY = Math.max(pad, (minSize - (goal.bottom - goal.top)) / 2);
    const { clamp } = THREE.MathUtils;
    goal.left = clamp(goal.left - growX, area.left, area.right - minSize);
    goal.top = clamp(goal.top - growY, area.top, area.bottom - minSize);
    goal.right = clamp(goal.right + growX, goal.left + minSize, area.right);
    goal.bottom = clamp(goal.bottom + growY, goal.top + minSize, area.bottom);
  }

  private start(): void {
    const { box, goal } = this;
    const grow = (SCOPE.frame.startScale - 1) / 2;
    const growX = (goal.right - goal.left) * grow;
    const growY = (goal.bottom - goal.top) * grow;
    box.left = goal.left - growX;
    box.right = goal.right + growX;
    box.top = goal.top - growY;
    box.bottom = goal.bottom + growY;
    this.isShown = true;
    this.element.classList.add('seen');
  }

  private ease(share: number): void {
    const { box, goal } = this;
    box.left += (goal.left - box.left) * share;
    box.top += (goal.top - box.top) * share;
    box.right += (goal.right - box.right) * share;
    box.bottom += (goal.bottom - box.bottom) * share;
  }

  private draw(): void {
    const { corner, labelGap } = SCOPE.frame;
    const { left, top, right, bottom } = this.box;
    const size = Math.min(corner, (right - left) / 3, (bottom - top) / 3);
    const arm = size.toFixed(1);
    const x0 = left.toFixed(1);
    const y0 = top.toFixed(1);
    const x1 = right.toFixed(1);
    const y1 = bottom.toFixed(1);
    this.corners.setAttribute(
      'd',
      `M${x0} ${y0}m0 ${arm}v-${arm}h${arm}` +
        `M${x1} ${y0}m-${arm} 0h${arm}v${arm}` +
        `M${x0} ${y1}m0 -${arm}v${arm}h${arm}` +
        `M${x1} ${y1}m-${arm} 0h${arm}v-${arm}`,
    );
    this.label.setAttribute('x', ((left + right) / 2).toFixed(1));
    this.label.setAttribute('y', (top - labelGap).toFixed(1));
  }
}
