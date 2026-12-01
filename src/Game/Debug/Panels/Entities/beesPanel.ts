import type { FolderApi } from 'tweakpane';
import { BEES } from '../../../../Config/bees';
import type Bees from '../../../Entities/Bees/Bees';
import { addMaterialBinding } from '../materialBinding';

export function addBeesPanel(parent: FolderApi, bees: Bees): void {
  const folder = parent.addFolder({ title: 'Bees', expanded: false });
  const { params } = bees;
  const format = (value: number): string => value.toFixed(0);

  folder.addBinding(bees, 'hiveCount', {
    label: 'hives',
    readonly: true,
    format,
  });
  folder.addBinding(bees, 'wholeHives', {
    label: 'whole',
    readonly: true,
    format,
  });
  folder.addBinding(bees, 'aliveBees', {
    label: 'bees',
    readonly: true,
    format,
  });
  folder.addBinding(bees, 'angryHives', {
    label: 'angry',
    readonly: true,
    format,
  });

  const temper = folder.addFolder({ title: 'Temper', expanded: false });
  temper.addBinding(params, 'alertRadius', {
    label: 'alert radius',
    min: 2,
    max: 20,
    step: 0.5,
  });
  temper.addBinding(params, 'attackRadius', {
    label: 'attack radius',
    min: 1,
    max: 15,
    step: 0.5,
  });
  temper.addBinding(params, 'attackDelay', {
    label: 'attack delay',
    min: 0,
    max: 10,
    step: 0.5,
  });
  temper.addBinding(params, 'giveUpTime', {
    label: 'give up time',
    min: 5,
    max: 60,
    step: 1,
  });
  temper.addBinding(params, 'giveUpDistance', {
    label: 'give up distance',
    min: 10,
    max: 80,
    step: 1,
  });

  const attack = folder.addFolder({ title: 'Attack', expanded: false });
  attack.addBinding(params, 'chaseSpeed', {
    label: 'chase speed',
    min: 1,
    max: 15,
    step: 0.5,
  });
  attack.addBinding(params, 'stingDamage', {
    label: 'sting',
    min: 0,
    max: 1,
    step: 0.25,
  });
  attack.addBinding(params, 'stingCooldown', {
    label: 'cooldown',
    min: 0.1,
    max: 3,
    step: 0.1,
  });

  folder.addBinding(bees.swarm.lift, 'value', {
    label: 'lift',
    min: 0,
    max: 1,
    step: 0.01,
  });
  folder.addButton({ title: 'Anger nearest hive' }).on('click', () => {
    bees.angerNearest();
  });
  folder.addButton({ title: 'Regrow hives' }).on('click', () => {
    bees.regrowAll();
  });

  const resetHives = addMaterialBinding(folder, bees.hives.hiveMesh, 'hive');
  const resetBees = addMaterialBinding(folder, bees.swarm.mesh, 'bee');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    bees.resetParams();
    bees.swarm.lift.value = BEES.lift;
    resetHives();
    resetBees();
    folder.refresh();
  });
}
