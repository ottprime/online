import { Injectable, inject } from '@angular/core';
import { TmdbPersonClient } from '@ottprime/shared/tmdb';
import { TmdbApiService } from './tmdb-api.service';
import { TmdbCacheService } from './tmdb-cache.service';
import { TmdbRuntimeService } from './tmdb-runtime.service';
import { createLogger } from '@ottprime/shared/logging';

const logger = createLogger('TMDB');

/** Angular facade for the shared person/combined-credits client. */
@Injectable({ providedIn: 'root' })
export class TmdbPersonService {
    private readonly client = new TmdbPersonClient(
        inject(TmdbRuntimeService),
        inject(TmdbApiService),
        inject(TmdbCacheService),
        (message) => logger.warn(message)
    );
    getPersonDetails(personId: number) {
        return this.client.getPersonDetails(personId);
    }
}
