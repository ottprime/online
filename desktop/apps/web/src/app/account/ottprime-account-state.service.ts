import { Injectable, computed, inject, signal } from '@angular/core';
import { Store } from '@ngrx/store';
import { PlaylistActions } from '@ottprime/m3u-state';
import type { OTTPrimeAccountCommand, OTTPrimeAccountResult } from '@ottprime/shared/interfaces';

export interface OTTPrimeProfile {
    id: string;
    name: string;
    isMain: boolean;
    shareSources?: boolean;
    /** The sources chosen for this sub-profile; replaces shareSources. */
    sharedSources?: string[];
}

export type OTTPrimeAccountStatus = OTTPrimeAccountResult;


/**
 * The account as the renderer sees it: profiles, the active one, and which
 * local source belongs to which profile. The source lists show the active
 * profile only (PlaylistActions.setAccountProfileFilter).
 */
@Injectable({ providedIn: 'root' })
export class OTTPrimeAccountState {
    private readonly store = inject(Store);
    readonly status = signal<OTTPrimeAccountStatus | null>(null);
    readonly profiles = computed(() => this.status()?.profiles ?? []);
    readonly activeProfileId = computed(() => this.status()?.activeProfileId ?? '');
    readonly activeProfile = computed(
        () => this.profiles().find((profile) => profile.id === this.activeProfileId()) ?? null
    );
    readonly signedIn = computed(() => this.status()?.phase === 'signedIn');

    get available(): boolean {
        return typeof window.electron?.yaiAccount === 'function';
    }

    /** Takes a status from any account command and updates the lists. */
    apply(status: OTTPrimeAccountStatus | null | undefined): void {
        if (!status) return;
        this.status.set(status);
        const active = status.profiles?.find((p) => p.id === status.activeProfileId);
        const main = status.profiles?.find((p) => p.isMain);
        const filter =
            status.phase === 'signedIn' && active && (status.profiles?.length ?? 0) > 1
                ? {
                      activeProfileId: active.id,
                      sharedProfileId:
                          !active.isMain && active.shareSources && !active.sharedSources
                              ? main?.id
                              : undefined,
                      sharedSources: active.sharedSources,
                      sourceProfiles: status.sourceProfiles ?? {},
                  }
                : null;
        this.store.dispatch(PlaylistActions.setAccountProfileFilter({ filter }));
    }

    async run(command: OTTPrimeAccountCommand): Promise<OTTPrimeAccountStatus | null> {
        const bridge = window.electron?.yaiAccount;
        if (typeof bridge !== 'function') return null;
        const result = await bridge(command);
        this.apply(result);
        return result;
    }

    refresh(): Promise<OTTPrimeAccountStatus | null> {
        return this.run({ cmd: 'status' });
    }

    profileOf(localId: string): OTTPrimeProfile | null {
        const id = this.status()?.sourceProfiles?.[localId];
        return this.profiles().find((profile) => profile.id === id) ?? null;
    }

    sourceCount(profileId: string): number {
        const map = this.status()?.sourceProfiles ?? {};
        return Object.values(map).filter((owner) => owner === profileId).length;
    }
}
