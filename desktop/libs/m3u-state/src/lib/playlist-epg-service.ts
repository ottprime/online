import type { Injector } from '@angular/core';
import { EpgService } from '@ottprime/epg/data-access';

export function getPlaylistEpgService(injector: Injector): EpgService {
    return injector.get(EpgService);
}
