import type { FolderApi } from 'tweakpane';
import type ShrineTester from '../../ShrineTester';
import { openShrineTest } from '../../shrineTest';

export function addShrineTestPanel(
  parent: FolderApi,
  tester: ShrineTester,
  playEnding: () => void,
): void {
  const folder = parent.addFolder({ title: 'Shrine test', index: 0 });
  const add = (title: string, press: () => void): void => {
    folder.addButton({ title }).on('click', press);
  };

  folder.addBinding(tester, 'status', { readonly: true });
  add('Win trial', () => {
    tester.win();
  });
  add('Lose trial', () => {
    tester.lose();
  });
  add('Knock out Inyo', () => {
    tester.knockOut();
  });
  add('Go to reward', () => {
    tester.goToReward();
  });
  add('Go to exit', () => {
    tester.goToExit();
  });
  add('Restart in Blue (first)', () => {
    openShrineTest('blue');
  });
  add('Restart in Red (second)', () => {
    openShrineTest('red');
  });
  add('Restart in Green (last)', () => {
    openShrineTest('green');
  });
  add('Play ending now', playEnding);
}
