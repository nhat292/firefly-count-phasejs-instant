import type { IFB } from '../fb/IFB';

/**
 * Rewarded video: preload early, reload after every show (success or not), and grant the reward
 * only when showRewarded() resolves true. With no placement configured or no fill, `ready` stays
 * false and the game hides the ad button.
 */
export class AdService {
  ready = false;
  private loading = false;

  constructor(private fb: IFB, private placementId: string) {}

  get enabled(): boolean {
    return this.fb.isReal && !!this.placementId;
  }

  async preload(): Promise<void> {
    if (!this.enabled || this.ready || this.loading) return;
    this.loading = true;
    this.ready = await this.fb.loadRewarded(this.placementId);
    this.loading = false;
    console.info('[ads]', this.ready ? 'ad_ready' : 'ad_fail_load');
  }

  async showRewarded(): Promise<boolean> {
    if (!this.ready) return false;
    this.ready = false;
    console.info('[ads] ad_offer_accepted');
    const watched = await this.fb.showRewarded();
    console.info('[ads]', watched ? 'ad_watch' : 'ad_fail_show');
    void this.preload();
    return watched;
  }
}
