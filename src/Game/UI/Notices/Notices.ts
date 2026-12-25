import { HUD_MOTION, NOTICES, REGION_CARD } from '../../../Config/hud';
import type { RewardCard } from '../../../Types/chests';
import type {
  BannerRequest,
  NoticesEvents,
  NoticesState,
  ToastRequest,
} from '../../../Types/hud';
import EventEmitter from '../../Core/EventEmitter';
import Banner from '../Banner/Banner';
import type HudStack from '../Hud/HudStack';
import ItemGet from '../ItemGet/ItemGet';
import RegionCard from '../RegionCard/RegionCard';
import Toast from '../Toast/Toast';

interface WaitingToast {
  readonly request: ToastRequest;
  age: number;
}

type CentrePiece = 'card' | 'banner' | 'region';

export default class Notices {
  private readonly stack: HudStack;
  private readonly banner: Banner;
  private readonly regionCard: RegionCard;
  private readonly toast: Toast;
  private readonly cards: RewardCard[];
  private readonly banners: BannerRequest[];
  private readonly toasts: WaitingToast[];
  private readonly seen: Set<number>;
  private showing: CentrePiece | null;
  private holdLeft: number;
  private quietLeft: number;
  private toastLeft: number;
  private candidate: number;
  private settled: number; // s Inyo has stayed in the candidate region
  private announced: number; // region the last card was for, -1 before any

  public readonly itemGet: ItemGet;
  public readonly events: EventEmitter<NoticesEvents>;

  public constructor(stack: HudStack, seenRegions: readonly number[]) {
    this.stack = stack;
    this.itemGet = new ItemGet(stack);
    this.banner = new Banner();
    this.regionCard = new RegionCard();
    this.toast = new Toast();
    stack.add(this.banner.element);
    stack.add(this.regionCard.element);
    stack.add(this.toast.element);
    this.cards = [];
    this.banners = [];
    this.toasts = [];
    this.seen = new Set(seenRegions);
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

  public get isClear(): boolean {
    return !this.showing && this.quietLeft <= 0 && this.toastLeft <= 0;
  }

  public showCard(card: RewardCard): void {
    this.cards.push(card);
  }

  public showBanner(request: BannerRequest): void {
    this.banners.push(request);
  }

  public showToast(request: ToastRequest): void {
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
    const card = this.cards.shift();
    if (card) {
      this.takeCentre('card');
      this.itemGet.show(card);
      return;
    }
    const banner = this.banners.shift();
    if (banner) {
      this.banner.set(banner);
      this.takeCentre('banner', banner.hold ?? NOTICES.bannerHold);
      this.stack.setVisible(this.banner.element, true);
      return;
    }
    this.nextToast();
  }

  public destroy(): void {
    this.events.destroy();
    this.itemGet.destroy();
  }

  private updateCentre(delta: number): void {
    this.quietLeft = Math.max(0, this.quietLeft - delta);
    if (this.showing !== 'banner' && this.showing !== 'region') return;
    this.holdLeft -= delta;
    if (this.holdLeft > 0) return;
    const element =
      this.showing === 'banner' ? this.banner.element : this.regionCard.element;
    this.stack.setVisible(element, false);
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
      this.settled < REGION_CARD.settle ||
      state.isBlocked ||
      state.isHeld ||
      this.showing ||
      this.quietLeft > 0 ||
      this.cards.length > 0 ||
      this.banners.length > 0
    )
      return;
    const isFirst = !this.seen.has(region);
    this.announced = region;
    this.regionCard.set(region, isFirst);
    this.takeCentre(
      'region',
      isFirst ? REGION_CARD.firstHold : REGION_CARD.revisitHold,
    );
    this.stack.setVisible(this.regionCard.element, true);
    if (!isFirst) return;
    this.seen.add(region);
    this.events.emit('regionSeen', [...this.seen]);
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
