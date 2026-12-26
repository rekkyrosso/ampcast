import type React from 'react';
import type {Observable} from 'rxjs';
import BaseMediaService from './BaseMediaService';
import PersonalMediaLibrary from './PersonalMediaLibrary';
import PersonalMediaServerSettings from './PersonalMediaServerSettings';
import PlaybackReporter from './PlaybackReporter';
import ServiceType from './ServiceType';

export default interface PersonalMediaService
    extends BaseMediaService, Partial<PersonalMediaServerSettings> {
    readonly host: string;
    readonly serviceType: ServiceType.PersonalMedia;
    // Everything below here should be optional.
    readonly Components?: BaseMediaService['Components'] & {
        ServerSettings?: React.FC<{service: PersonalMediaService}>;
    };
    readonly isLibraryLoading?: boolean;
    readonly playbackReporter?: PlaybackReporter;
    observeIsLibraryLoading?(this: unknown): Observable<boolean>;
    getLibraries?(this: unknown): Promise<readonly PersonalMediaLibrary[]>;
    loadLibrary?(this: unknown): Promise<void>;
}
