import { Injectable } from '@angular/core';
import { TmdbApiClient } from '@ottprime/shared/tmdb';
export { TmdbApiError, isTmdbNotFound } from '@ottprime/shared/tmdb';

@Injectable({ providedIn: 'root' })
export class TmdbApiService extends TmdbApiClient {
    constructor() {
        super();
    }
}
