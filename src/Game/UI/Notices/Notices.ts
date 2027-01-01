import { HUD_MOTION, NOTICES, REGION_CARD } from '../../../Config/hud';
import { REGIONS } from '../../../Config/regions';
import type { RewardCard } from '../../../Types/chests';
import type {
  NoticesEvents,
  NoticesState,
  TitleRequest,
  ToastRequest,
} from '../../../Types/hud';
import EventEmitter from '../../Core/EventEmitter';
import { shrineName } from '../../Utils/shrineName';
import type HudStack from '../Hud/HudStack';
import CardPictures from '../ItemGet/CardPictures';
import ItemGet from '../ItemGet/ItemGet';
import PlaceTitle from '../PlaceTitle/PlaceTitle';
import Toast from '../Toast/Toast';

interface WaitingToast {
  readonly request: ToastRequest;
  age: number;
}

type CentrePiece = 'card' | 'title';

export default class Notices {
  private readonly stack: HudStack;
  private readonly title: PlaceTitle;
  private readonly toast: Toast;
  private readonly pictures: CardPictures;
  private readonly cards: RewardCard[];
  private readonly titles: TitleRequest[];
  private readonly toasts: WaitingToast[];
  private readonly seen: Set<number>;
  private loadingCards: number; // cards promised but still waiting for their picture
  private pictureWait: number; // time the next card has waited for its picture
  private showing: CentrePiece | null;
  private holdLeft: number;
  private quietLeft: number;
  private toastLeft: number;
  private candidate: number;
  private settled: number; // time Inyo has stayed in the candidate region
  private announced: number; // region the last card was for, -1 before any

  public readonly itemGet: ItemGet;
  public readonly events: EventEmitter<NoticesEvents>;

  public constructor(stack: HudStack, seenRegions: readonly number[]) {
    this.stack = stack;
    this.itemGet = new ItemGet(stack);
    this.title = new PlaceTitle();
    this.toast = new Toast();
    stack.add(this.title.element);
    stack.add(this.toast.element);
    this.pictures = new CardPictures();
    this.cards = [];
    this.titles = [];
    this.toasts = [];
    this.seen = new Set(seenRegions);
    this.loadingCards = 0;
    this.pictureWait = 0;
    this.showing = null;
    this.holdLeft = 0;
    this.quietLeft = 0;
    this.toastLeft = 0;
    this.candidate = -1;
    this.settled = 0;
    this.announced = -1;
    this.events = new EventEmitter();
    this.itemGet.events.on('closed', this.onCardClosed);
  }

  public get isBusy(): boolean {
    return this.showing !== null;
  }

  public get isTitled(): boolean {
    return this.showing === 'title' && this.holdLeft > 0;
  }

  public get isClear(): boolean {
    return (
      !this.showing &&
      this.quietLeft <= 0 &&
      this.toastLeft <= 0 &&
      this.loadingCards === 0 &&
      this.cards.length === 0 &&
      this.titles.length === 0
    );
  }

  public loadPictures(paths: readonly string[]): void {
    for (const path of paths) this.pictures.load(path);
  }

  public showCard(card: RewardCard): void {
    this.pictures.load(card.art);
    this.cards.push(card);
  }

  public showCardWhenReady(loading: Promise<RewardCard>): void {
    this.loadingCards++;
    loading
      .then((card) => {
        this.showCard(card);
      })
      .catch(console.error)
      .finally(() => {
        this.loadingCards--;
      });
  }

  public showTitle(request: TitleRequest): void {
    this.titles.push(request);
    if (request.region !== undefined) this.announced = request.region;
  }

  public showToast(request: ToastRequest): void {
    if (request.isTakingOver) this.dropOld();
    const duplicate = this.toasts.findIndex(
      (waiting) => waiting.request.text === request.text,
    );
    if (duplicate >= 0) this.toasts.splice(duplicate, 1);
    this.toasts.push({ request, age: 0 });
    while (this.toasts.length > NOTICES.toastWaitMax) this.toasts.shift();
  }

  public update(delta: number, state: NoticesState): void {
    this.itemGet.update(delta);
    this.updateCentre(delta);
    this.updateToasts(delta);
    this.updateRegion(delta, state);
    if (this.showing || this.quietLeft > 0 || state.isHeld) return;
    const [card] = this.cards;
    if (card) {
      this.pictureWait += delta;
      if (
        this.pictures.isLoading(card.art) &&
        this.pictureWait < NOTICES.pictureWait
      )
        return;
      this.pictureWait = 0;
      this.cards.shift();
      this.takeCentre('card');
      this.itemGet.show(card);
      return;
    }
    const title = this.titles.shift();
    if (title) {
      this.present(title);
      return;
    }
    this.nextToast();
  }

  public destroy(): void {
    this.events.destroy();
    this.itemGet.destroy();
    this.pictures.destroy();
  }

  private dropOld(): void {
    this.titles.length = 0;
    this.toasts.length = 0;
    if (this.showing === 'title')
      this.holdLeft = Math.min(this.holdLeft, NOTICES.titleFade);
    if (this.toastLeft <= 0) return;
    this.toastLeft = 0;
    this.stack.setVisible(this.toast.element, false);
    this.quietLeft = Math.max(this.quietLeft, HUD_MOTION.exit);
  }

  private updateCentre(delta: number): void {
    this.quietLeft = Math.max(0, this.quietLeft - delta);
    if (this.showing !== 'title') return;
    this.holdLeft -= delta;
    if (this.holdLeft <= NOTICES.titleFade) this.title.leave();
    if (this.holdLeft > 0) return;
    this.stack.setVisible(this.title.element, false);
    this.release();
  }

  private updateToasts(delta: number): void {
    for (const waiting of this.toasts) waiting.age += delta;
    if (this.toastLeft <= 0) return;
    this.toastLeft -= delta;
    if (this.toastLeft > 0) return;
    this.stack.setVisible(this.toast.element, false);
    this.quietLeft = Math.max(this.quietLeft, HUD_MOTION.exit);
  }

  private updateRegion(delta: number, state: NoticesState): void {
    if (state.region !== this.candidate) {
      this.candidate = state.region;
      this.settled = 0;
    }
    this.settled += delta;
    const region = this.candidate;
    if (
      region < 0 ||
      region === this.announced ||
      this.settled < REGION_CARD.settle
    )
      return;
    if (state.isInVillage) {
      this.announced = region;
      return;
    }
    if (
      state.isBlocked ||
      state.isHeld ||
      this.showing ||
      this.quietLeft > 0 ||
      this.cards.length > 0 ||
      this.titles.length > 0
    )
      return;
    const isFirst = !this.seen.has(region);
    this.announced = region;
    this.present({
      title: REGIONS.titles[region] ?? '',
      sub: shrineName(region),
      hold: isFirst ? REGION_CARD.firstHold : REGION_CARD.revisitHold,
    });
    if (!isFirst) return;
    this.seen.add(region);
    this.events.emit('regionSeen', [...this.seen]);
  }

  private present(title: TitleRequest): void {
    this.title.set(title);
    this.takeCentre('title', title.hold ?? NOTICES.titleHold);
    this.stack.setVisible(this.title.element, true);
  }

  private nextToast(): void {
    if (this.toastLeft > 0) return;
    let waiting = this.toasts.shift();
    while (waiting && waiting.age > NOTICES.toastStale) {
      waiting = this.toasts.shift();
    }
    if (!waiting) return;
    this.toast.set(waiting.request);
    const hold = waiting.request.hold ?? NOTICES.toastHold;
    this.toastLeft = Math.max(
      this.toasts.length > 0 ? Math.min(hold, NOTICES.toastChainHold) : hold,
      Notices.readTime(waiting.request.text),
    );
    this.stack.setVisible(this.toast.element, true);
  }

  private takeCentre(piece: CentrePiece, hold = 0): void {
    if (this.toastLeft > 0) {
      this.toastLeft = 0;
      this.stack.setVisible(this.toast.element, false);
    }
    this.showing = piece;
    this.holdLeft = hold;
  }

  private release(): void {
    this.showing = null;
    this.quietLeft = HUD_MOTION.exit + NOTICES.gap;
  }

  private static readTime(text: string): number {
    return NOTICES.readBase + text.length / NOTICES.readRate;
  }

  private readonly onCardClosed = (): void => {
    this.release();
  };
}
